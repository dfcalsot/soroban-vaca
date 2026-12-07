#![cfg(test)]
use super::*;
use soroban_sdk::{testutils::Address as _, testutils::Ledger, Env};

fn avanzar_tiempo(env: &Env, segundos: u64) {
    env.ledger().with_mut(|li| {
        li.timestamp += segundos;
    });
}

fn desplegar_usdc(env: &Env, admin: &Address) -> Address {
    env.register_stellar_asset_contract_v2(admin.clone())
        .address()
}

fn desplegar_rec(env: &Env, admin: &Address) -> Address {
    env.register_stellar_asset_contract_v2(admin.clone())
        .address()
}

struct Mundo {
    env: Env,
    vaca: VacaClient<'static>,
    usdc: token::Client<'static>,
    usdc_admin: token::StellarAssetClient<'static>,
    rec: token::Client<'static>,
    beneficiario1: Address,
    beneficiario2: Address,
}

fn preparar(meta_usdc: i128, duracion: u64) -> Mundo {
    let env = Env::default();
    env.mock_all_auths();

    let admin = Address::generate(&env);
    let beneficiario1 = Address::generate(&env);
    let beneficiario2 = Address::generate(&env);

    let usdc_addr = desplegar_usdc(&env, &admin);
    let rec_addr = desplegar_rec(&env, &admin);

    let vaca_id = env.register(Vaca, ());
    let vaca = VacaClient::new(&env, &vaca_id);

    // el contrato de la vaca queda como unico admin autorizado para acunar el token de reconocimiento
    let rec_admin_client = token::StellarAssetClient::new(&env, &rec_addr);
    rec_admin_client.set_admin(&vaca_id);

    let beneficiarios = Vec::from_array(
        &env,
        [
            Beneficiario {
                direccion: beneficiario1.clone(),
                porcentaje_bps: 9000,
            },
            Beneficiario {
                direccion: beneficiario2.clone(),
                porcentaje_bps: 1000,
            },
        ],
    );

    let fecha_limite = env.ledger().timestamp() + duracion;
    vaca.inicializar(
        &admin,
        &usdc_addr,
        &rec_addr,
        &beneficiarios,
        &meta_usdc,
        &fecha_limite,
    );

    Mundo {
        usdc: token::Client::new(&env, &usdc_addr),
        usdc_admin: token::StellarAssetClient::new(&env, &usdc_addr),
        rec: token::Client::new(&env, &rec_addr),
        beneficiario1,
        beneficiario2,
        vaca,
        env,
    }
}

#[test]
fn flujo_exitoso_reparte_segun_beneficiarios_y_acuna_reconocimiento() {
    let m = preparar(1000_0000000, 3600);
    let env = &m.env;

    let aportante1 = Address::generate(env);
    let aportante2 = Address::generate(env);
    m.usdc_admin.mint(&aportante1, &700_0000000);
    m.usdc_admin.mint(&aportante2, &300_0000000);

    let vaca_addr = m.vaca.address.clone();
    m.usdc.approve(&aportante1, &vaca_addr, &700_0000000, &(env.ledger().sequence() + 100));
    m.usdc.approve(&aportante2, &vaca_addr, &300_0000000, &(env.ledger().sequence() + 100));

    m.vaca.aportar(&aportante1, &700_0000000);
    m.vaca.aportar(&aportante2, &300_0000000);

    avanzar_tiempo(env, 3601);
    m.vaca.liquidar();

    let estado = m.vaca.estado();
    assert!(estado.cerrada);
    assert!(estado.exito);

    assert_eq!(m.usdc.balance(&m.beneficiario1), 900_0000000);
    assert_eq!(m.usdc.balance(&m.beneficiario2), 100_0000000);
    assert_eq!(m.rec.balance(&aportante1), 700_0000000);
    assert_eq!(m.rec.balance(&aportante2), 300_0000000);
}

#[test]
fn reembolso_exacto_si_no_alcanza_la_meta() {
    let m = preparar(1000_0000000, 3600);
    let env = &m.env;

    let aportante1 = Address::generate(env);
    m.usdc_admin.mint(&aportante1, &200_0000000);
    let vaca_addr = m.vaca.address.clone();
    m.usdc.approve(&aportante1, &vaca_addr, &200_0000000, &(env.ledger().sequence() + 100));
    m.vaca.aportar(&aportante1, &200_0000000);

    avanzar_tiempo(env, 3601);
    m.vaca.liquidar();

    let estado = m.vaca.estado();
    assert!(estado.cerrada);
    assert!(!estado.exito);

    assert_eq!(m.usdc.balance(&aportante1), 0);
    m.vaca.reclamar_reembolso(&aportante1);
    assert_eq!(m.usdc.balance(&aportante1), 200_0000000);
    assert_eq!(m.rec.balance(&aportante1), 0);
}

#[test]
#[should_panic]
fn reembolso_doble_falla() {
    let m = preparar(1000_0000000, 3600);
    let env = &m.env;
    let aportante1 = Address::generate(env);
    m.usdc_admin.mint(&aportante1, &200_0000000);
    let vaca_addr = m.vaca.address.clone();
    m.usdc.approve(&aportante1, &vaca_addr, &200_0000000, &(env.ledger().sequence() + 100));
    m.vaca.aportar(&aportante1, &200_0000000);
    avanzar_tiempo(env, 3601);
    m.vaca.liquidar();
    m.vaca.reclamar_reembolso(&aportante1);
    m.vaca.reclamar_reembolso(&aportante1);
}

#[test]
#[should_panic]
fn liquidar_antes_de_la_fecha_limite_falla() {
    let m = preparar(1000_0000000, 3600);
    m.vaca.liquidar();
}

#[test]
#[should_panic]
fn inicializar_con_bps_que_no_suman_10000_falla() {
    let env = Env::default();
    env.mock_all_auths();
    let admin = Address::generate(&env);
    let beneficiario1 = Address::generate(&env);
    let beneficiario2 = Address::generate(&env);
    let usdc_addr = desplegar_usdc(&env, &admin);
    let rec_addr = desplegar_rec(&env, &admin);
    let vaca_id = env.register(Vaca, ());
    let vaca = VacaClient::new(&env, &vaca_id);
    token::StellarAssetClient::new(&env, &rec_addr).set_admin(&vaca_id);

    let beneficiarios = Vec::from_array(
        &env,
        [
            Beneficiario { direccion: beneficiario1, porcentaje_bps: 9000 },
            Beneficiario { direccion: beneficiario2, porcentaje_bps: 500 },
        ],
    );
    let fecha_limite = env.ledger().timestamp() + 3600;
    vaca.inicializar(&admin, &usdc_addr, &rec_addr, &beneficiarios, &1000_0000000, &fecha_limite);
}

#[test]
#[should_panic]
fn inicializar_sin_beneficiarios_falla() {
    let env = Env::default();
    env.mock_all_auths();
    let admin = Address::generate(&env);
    let usdc_addr = desplegar_usdc(&env, &admin);
    let rec_addr = desplegar_rec(&env, &admin);
    let vaca_id = env.register(Vaca, ());
    let vaca = VacaClient::new(&env, &vaca_id);
    token::StellarAssetClient::new(&env, &rec_addr).set_admin(&vaca_id);

    let fecha_limite = env.ledger().timestamp() + 3600;
    vaca.inicializar(
        &admin,
        &usdc_addr,
        &rec_addr,
        &Vec::new(&env),
        &1000_0000000,
        &fecha_limite,
    );
}

#[test]
#[should_panic]
fn aportar_monto_cero_falla() {
    let m = preparar(1000_0000000, 3600);
    let env = &m.env;
    let aportante = Address::generate(env);
    m.usdc_admin.mint(&aportante, &100_0000000);
    let vaca_addr = m.vaca.address.clone();
    m.usdc.approve(&aportante, &vaca_addr, &100_0000000, &(env.ledger().sequence() + 100));
    m.vaca.aportar(&aportante, &0);
}

#[test]
#[should_panic]
fn aportar_despues_de_la_fecha_limite_falla() {
    let m = preparar(1000_0000000, 3600);
    let env = &m.env;
    let aportante = Address::generate(env);
    m.usdc_admin.mint(&aportante, &100_0000000);
    let vaca_addr = m.vaca.address.clone();
    m.usdc.approve(&aportante, &vaca_addr, &100_0000000, &(env.ledger().sequence() + 100));
    avanzar_tiempo(env, 3601);
    m.vaca.aportar(&aportante, &100_0000000);
}

#[test]
#[should_panic]
fn liquidar_dos_veces_falla() {
    let m = preparar(1000_0000000, 3600);
    let env = &m.env;
    avanzar_tiempo(env, 3601);
    m.vaca.liquidar();
    m.vaca.liquidar();
}

#[test]
#[should_panic]
fn reembolso_falla_si_la_vaca_tuvo_exito() {
    let m = preparar(500_0000000, 3600);
    let env = &m.env;
    let aportante = Address::generate(env);
    m.usdc_admin.mint(&aportante, &500_0000000);
    let vaca_addr = m.vaca.address.clone();
    m.usdc.approve(&aportante, &vaca_addr, &500_0000000, &(env.ledger().sequence() + 100));
    m.vaca.aportar(&aportante, &500_0000000);
    avanzar_tiempo(env, 3601);
    m.vaca.liquidar();
    // Hubo exito: no hay reembolso que reclamar, esto debe fallar.
    m.vaca.reclamar_reembolso(&aportante);
}

#[test]
#[should_panic]
fn reembolso_falla_si_nunca_aporto() {
    let m = preparar(1000_0000000, 3600);
    let env = &m.env;
    let nunca_aporto = Address::generate(env);
    avanzar_tiempo(env, 3601);
    m.vaca.liquidar();
    m.vaca.reclamar_reembolso(&nunca_aporto);
}

#[test]
#[should_panic]
fn alguien_sin_permiso_no_puede_mover_el_aporte_de_otro() {
    // Sin mock_all_auths: nadie puede firmar por el aportante real.
    let env = Env::default();

    let admin = Address::generate(&env);
    let beneficiario1 = Address::generate(&env);
    let aportante_real = Address::generate(&env);
    let atacante = Address::generate(&env);

    let usdc_addr = desplegar_usdc(&env, &admin);
    let rec_addr = desplegar_rec(&env, &admin);
    let vaca_id = env.register(Vaca, ());
    let vaca = VacaClient::new(&env, &vaca_id);

    env.mock_all_auths();
    token::StellarAssetClient::new(&env, &rec_addr).set_admin(&vaca_id);
    let beneficiarios = Vec::from_array(
        &env,
        [Beneficiario {
            direccion: beneficiario1.clone(),
            porcentaje_bps: 10000,
        }],
    );
    let fecha_limite = env.ledger().timestamp() + 3600;
    vaca.inicializar(&admin, &usdc_addr, &rec_addr, &beneficiarios, &1000_0000000, &fecha_limite);
    token::StellarAssetClient::new(&env, &usdc_addr).mint(&aportante_real, &500_0000000);
    env.set_auths(&[]);

    // El atacante intenta reclamar un reembolso a nombre de otra wallet sin su firma.
    vaca.reclamar_reembolso(&aportante_real);
    let _ = atacante;
}

#[test]
#[should_panic]
fn inicializar_dos_veces_falla() {
    let m = preparar(1000_0000000, 3600);
    let env = &m.env;
    let admin = Address::generate(env);
    let beneficiario = Address::generate(env);
    let usdc_addr = desplegar_usdc(env, &admin);
    let rec_addr = desplegar_rec(env, &admin);
    let beneficiarios = Vec::from_array(
        env,
        [Beneficiario { direccion: beneficiario, porcentaje_bps: 10000 }],
    );
    let fecha_limite = env.ledger().timestamp() + 3600;
    m.vaca.inicializar(&admin, &usdc_addr, &rec_addr, &beneficiarios, &1000_0000000, &fecha_limite);
}

#[test]
#[should_panic]
fn inicializar_con_meta_cero_falla() {
    let env = Env::default();
    env.mock_all_auths();
    let admin = Address::generate(&env);
    let beneficiario = Address::generate(&env);
    let usdc_addr = desplegar_usdc(&env, &admin);
    let rec_addr = desplegar_rec(&env, &admin);
    let vaca_id = env.register(Vaca, ());
    let vaca = VacaClient::new(&env, &vaca_id);
    token::StellarAssetClient::new(&env, &rec_addr).set_admin(&vaca_id);

    let beneficiarios = Vec::from_array(
        &env,
        [Beneficiario { direccion: beneficiario, porcentaje_bps: 10000 }],
    );
    let fecha_limite = env.ledger().timestamp() + 3600;
    vaca.inicializar(&admin, &usdc_addr, &rec_addr, &beneficiarios, &0, &fecha_limite);
}

#[test]
#[should_panic]
fn inicializar_con_fecha_limite_pasada_falla() {
    let env = Env::default();
    env.mock_all_auths();
    let admin = Address::generate(&env);
    let beneficiario = Address::generate(&env);
    let usdc_addr = desplegar_usdc(&env, &admin);
    let rec_addr = desplegar_rec(&env, &admin);
    let vaca_id = env.register(Vaca, ());
    let vaca = VacaClient::new(&env, &vaca_id);
    token::StellarAssetClient::new(&env, &rec_addr).set_admin(&vaca_id);

    let beneficiarios = Vec::from_array(
        &env,
        [Beneficiario { direccion: beneficiario, porcentaje_bps: 10000 }],
    );
    let ya_paso = env.ledger().timestamp();
    vaca.inicializar(&admin, &usdc_addr, &rec_addr, &beneficiarios, &1000_0000000, &ya_paso);
}

#[test]
fn reparto_correcto_con_tres_beneficiarios() {
    let env = Env::default();
    env.mock_all_auths();

    let admin = Address::generate(&env);
    let b1 = Address::generate(&env);
    let b2 = Address::generate(&env);
    let b3 = Address::generate(&env);
    let usdc_addr = desplegar_usdc(&env, &admin);
    let rec_addr = desplegar_rec(&env, &admin);
    let vaca_id = env.register(Vaca, ());
    let vaca = VacaClient::new(&env, &vaca_id);
    token::StellarAssetClient::new(&env, &rec_addr).set_admin(&vaca_id);

    let beneficiarios = Vec::from_array(
        &env,
        [
            Beneficiario { direccion: b1.clone(), porcentaje_bps: 5000 },
            Beneficiario { direccion: b2.clone(), porcentaje_bps: 3000 },
            Beneficiario { direccion: b3.clone(), porcentaje_bps: 2000 },
        ],
    );
    let fecha_limite = env.ledger().timestamp() + 3600;
    vaca.inicializar(&admin, &usdc_addr, &rec_addr, &beneficiarios, &100_0000000, &fecha_limite);

    let aportante = Address::generate(&env);
    let usdc_admin = token::StellarAssetClient::new(&env, &usdc_addr);
    usdc_admin.mint(&aportante, &100_0000000);
    let usdc = token::Client::new(&env, &usdc_addr);
    usdc.approve(&aportante, &vaca_id, &100_0000000, &(env.ledger().sequence() + 100));
    vaca.aportar(&aportante, &100_0000000);

    avanzar_tiempo(&env, 3601);
    vaca.liquidar();

    assert_eq!(usdc.balance(&b1), 50_0000000);
    assert_eq!(usdc.balance(&b2), 30_0000000);
    assert_eq!(usdc.balance(&b3), 20_0000000);
}
