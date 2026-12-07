#![no_std]
use soroban_sdk::{contract, contractimpl, contracttype, token, Address, Env, Vec};

#[contracttype]
#[derive(Clone)]
pub enum DataKey {
    Admin,
    UsdcToken,
    RecToken,
    Beneficiarios,
    MetaUsdc,
    FechaLimite,
    TotalAportado,
    Cerrada,
    Exito,
    Aportantes,
    Aporte(Address),
    Reclamado(Address),
}

#[contracttype]
#[derive(Clone)]
pub struct Beneficiario {
    pub direccion: Address,
    pub porcentaje_bps: u32,
}

#[contracttype]
#[derive(Clone)]
pub struct EstadoVaca {
    pub total_aportado: i128,
    pub meta_usdc: i128,
    pub fecha_limite: u64,
    pub cerrada: bool,
    pub exito: bool,
}

#[contract]
pub struct Vaca;

#[contractimpl]
impl Vaca {
    pub fn inicializar(
        env: Env,
        admin: Address,
        usdc_token: Address,
        rec_token: Address,
        beneficiarios: Vec<Beneficiario>,
        meta_usdc: i128,
        fecha_limite: u64,
    ) {
        if env.storage().instance().has(&DataKey::Admin) {
            panic!("ya inicializada");
        }
        admin.require_auth();

        if meta_usdc <= 0 {
            panic!("meta debe ser mayor a 0");
        }
        if fecha_limite <= env.ledger().timestamp() {
            panic!("fecha limite debe ser futura");
        }
        if beneficiarios.is_empty() {
            panic!("debe haber al menos un beneficiario");
        }
        let mut suma_bps: u32 = 0;
        for b in beneficiarios.iter() {
            suma_bps += b.porcentaje_bps;
        }
        if suma_bps != 10000 {
            panic!("los porcentajes de beneficiarios deben sumar 10000 bps");
        }

        env.storage().instance().set(&DataKey::Admin, &admin);
        env.storage().instance().set(&DataKey::UsdcToken, &usdc_token);
        env.storage().instance().set(&DataKey::RecToken, &rec_token);
        env.storage()
            .instance()
            .set(&DataKey::Beneficiarios, &beneficiarios);
        env.storage().instance().set(&DataKey::MetaUsdc, &meta_usdc);
        env.storage()
            .instance()
            .set(&DataKey::FechaLimite, &fecha_limite);
        env.storage().instance().set(&DataKey::TotalAportado, &0_i128);
        env.storage().instance().set(&DataKey::Cerrada, &false);
        env.storage().instance().set(&DataKey::Exito, &false);
        env.storage()
            .instance()
            .set(&DataKey::Aportantes, &Vec::<Address>::new(&env));
    }

    /// Mecanica 1: cobra USDC via approve previo (token.approve) + transfer_from.
    /// Mecanica 2: custodia el monto en el contrato hasta liquidar().
    pub fn aportar(env: Env, aportante: Address, monto: i128) {
        aportante.require_auth();

        if Self::cerrada_interno(&env) {
            panic!("la vaca ya esta cerrada");
        }
        if env.ledger().timestamp() >= Self::fecha_limite_interno(&env) {
            panic!("la vaca ya alcanzo su fecha limite");
        }
        if monto <= 0 {
            panic!("monto debe ser mayor a 0");
        }

        let usdc_addr: Address = env.storage().instance().get(&DataKey::UsdcToken).unwrap();
        let usdc_client = token::Client::new(&env, &usdc_addr);
        let aqui = env.current_contract_address();
        usdc_client.transfer_from(&aqui, &aportante, &aqui, &monto);

        let aporte_previo: i128 = env
            .storage()
            .persistent()
            .get(&DataKey::Aporte(aportante.clone()))
            .unwrap_or(0);
        if aporte_previo == 0 {
            let mut lista: Vec<Address> =
                env.storage().instance().get(&DataKey::Aportantes).unwrap();
            lista.push_back(aportante.clone());
            env.storage().instance().set(&DataKey::Aportantes, &lista);
        }
        env.storage()
            .persistent()
            .set(&DataKey::Aporte(aportante.clone()), &(aporte_previo + monto));

        let total: i128 = env.storage().instance().get(&DataKey::TotalAportado).unwrap();
        env.storage()
            .instance()
            .set(&DataKey::TotalAportado, &(total + monto));
    }

    /// Mecanica 3: al llegar la fecha limite, reparte entre beneficiarios fijos si se
    /// alcanzo la meta, o deja la vaca abierta a reembolso si no se alcanzo.
    /// Mecanica 4: si hubo exito, acuna token de reconocimiento 1:1 por aporte -
    /// este contrato es el unico admin autorizado para acunarlo.
    pub fn liquidar(env: Env) {
        if Self::cerrada_interno(&env) {
            panic!("ya fue liquidada");
        }
        if env.ledger().timestamp() < Self::fecha_limite_interno(&env) {
            panic!("aun no llega la fecha limite");
        }

        env.storage().instance().set(&DataKey::Cerrada, &true);

        let total: i128 = env.storage().instance().get(&DataKey::TotalAportado).unwrap();
        let meta: i128 = env.storage().instance().get(&DataKey::MetaUsdc).unwrap();

        if total < meta {
            return;
        }

        env.storage().instance().set(&DataKey::Exito, &true);

        let usdc_addr: Address = env.storage().instance().get(&DataKey::UsdcToken).unwrap();
        let usdc_client = token::Client::new(&env, &usdc_addr);
        let aqui = env.current_contract_address();
        let balance = usdc_client.balance(&aqui);

        let beneficiarios: Vec<Beneficiario> =
            env.storage().instance().get(&DataKey::Beneficiarios).unwrap();
        for b in beneficiarios.iter() {
            let monto = (balance * (b.porcentaje_bps as i128)) / 10000;
            if monto > 0 {
                usdc_client.transfer(&aqui, &b.direccion, &monto);
            }
        }

        let rec_addr: Address = env.storage().instance().get(&DataKey::RecToken).unwrap();
        let rec_admin = token::StellarAssetClient::new(&env, &rec_addr);
        let aportantes: Vec<Address> =
            env.storage().instance().get(&DataKey::Aportantes).unwrap();
        for direccion in aportantes.iter() {
            let aporte: i128 = env
                .storage()
                .persistent()
                .get(&DataKey::Aporte(direccion.clone()))
                .unwrap_or(0);
            if aporte > 0 {
                rec_admin.mint(&direccion, &aporte);
            }
        }
    }

    /// Mecanica 3: devuelve exactamente lo aportado si la vaca no alcanzo la meta.
    pub fn reclamar_reembolso(env: Env, aportante: Address) {
        aportante.require_auth();

        let cerrada: bool = env.storage().instance().get(&DataKey::Cerrada).unwrap_or(false);
        let exito: bool = env.storage().instance().get(&DataKey::Exito).unwrap_or(false);
        if !cerrada || exito {
            panic!("no hay reembolso disponible");
        }

        let ya_reclamo: bool = env
            .storage()
            .persistent()
            .get(&DataKey::Reclamado(aportante.clone()))
            .unwrap_or(false);
        if ya_reclamo {
            panic!("ya reclamaste tu reembolso");
        }

        let aporte: i128 = env
            .storage()
            .persistent()
            .get(&DataKey::Aporte(aportante.clone()))
            .unwrap_or(0);
        if aporte <= 0 {
            panic!("no tenes aportes para reembolsar");
        }

        env.storage()
            .persistent()
            .set(&DataKey::Reclamado(aportante.clone()), &true);

        let usdc_addr: Address = env.storage().instance().get(&DataKey::UsdcToken).unwrap();
        let usdc_client = token::Client::new(&env, &usdc_addr);
        usdc_client.transfer(&env.current_contract_address(), &aportante, &aporte);
    }

    // --- vistas de solo lectura, para la pagina de transparencia ---

    pub fn estado(env: Env) -> EstadoVaca {
        EstadoVaca {
            total_aportado: env.storage().instance().get(&DataKey::TotalAportado).unwrap(),
            meta_usdc: env.storage().instance().get(&DataKey::MetaUsdc).unwrap(),
            fecha_limite: env.storage().instance().get(&DataKey::FechaLimite).unwrap(),
            cerrada: env.storage().instance().get(&DataKey::Cerrada).unwrap(),
            exito: env.storage().instance().get(&DataKey::Exito).unwrap(),
        }
    }

    pub fn beneficiarios(env: Env) -> Vec<Beneficiario> {
        env.storage().instance().get(&DataKey::Beneficiarios).unwrap()
    }

    pub fn aportantes(env: Env) -> Vec<Address> {
        env.storage().instance().get(&DataKey::Aportantes).unwrap()
    }

    pub fn aporte_de(env: Env, aportante: Address) -> i128 {
        env.storage()
            .persistent()
            .get(&DataKey::Aporte(aportante))
            .unwrap_or(0)
    }

    fn cerrada_interno(env: &Env) -> bool {
        env.storage().instance().get(&DataKey::Cerrada).unwrap_or(false)
    }

    fn fecha_limite_interno(env: &Env) -> u64 {
        env.storage().instance().get(&DataKey::FechaLimite).unwrap()
    }
}

mod test;
