extern crate std;
use super::*;
use ed25519_dalek::{Signer, SigningKey};
use soroban_sdk::testutils::Address as _;

struct Setup {
    env: Env,
    app: ClaimLinkClient<'static>,
    usdc: token::Client<'static>,
    sender: Address,
    link: SigningKey,
    server: SigningKey,
}

fn setup() -> Setup {
    let env = Env::default();
    env.mock_all_auths();
    let link = SigningKey::from_bytes(&[1; 32]);
    let server = SigningKey::from_bytes(&[2; 32]);
    let approver = BytesN::from_array(&env, &server.verifying_key().to_bytes());
    let id = env.register(ClaimLink, (approver,));
    let asset = env.register_stellar_asset_contract_v2(Address::generate(&env));
    let sender = Address::generate(&env);
    token::StellarAssetClient::new(&env, &asset.address()).mint(&sender, &100);
    Setup {
        app: ClaimLinkClient::new(&env, &id),
        usdc: token::Client::new(&env, &asset.address()),
        env,
        sender,
        link,
        server,
    }
}

impl Setup {
    fn send(&self, protected: bool) -> u64 {
        let key = BytesN::from_array(&self.env, &self.link.verifying_key().to_bytes());
        self.app.send(&self.sender, &self.usdc.address, &20, &key, &protected)
    }
    fn sign(&self, who: &SigningKey, kind: &str, id: u64, to: &Address) -> BytesN<64> {
        let msg = self.app.message(&Symbol::new(&self.env, kind), &id, to);
        let mut buf = std::vec![0u8; msg.len() as usize];
        msg.copy_into_slice(&mut buf);
        BytesN::from_array(&self.env, &who.sign(&buf).to_bytes())
    }
}

#[test]
fn claim_pays_once() {
    let s = setup();
    let id = s.send(false);
    let to = Address::generate(&s.env);
    let sig = s.sign(&s.link, "claim", id, &to);
    s.app.claim(&id, &to, &sig, &None);
    assert_eq!(s.usdc.balance(&to), 20);
    assert!(s.app.try_claim(&id, &to, &sig, &None).is_err());
    assert!(s.app.try_cancel(&id).is_err());
}

#[test]
fn cancel_refunds_and_blocks_claim() {
    let s = setup();
    let id = s.send(false);
    s.app.cancel(&id);
    assert_eq!(s.usdc.balance(&s.sender), 100);
    let to = Address::generate(&s.env);
    let sig = s.sign(&s.link, "claim", id, &to);
    assert!(s.app.try_claim(&id, &to, &sig, &None).is_err());
}

#[test]
fn stranger_cannot_reuse_a_signature() {
    let s = setup();
    let id = s.send(false);
    let sig = s.sign(&s.link, "claim", id, &Address::generate(&s.env));
    let thief = Address::generate(&s.env);
    assert!(s.app.try_claim(&id, &thief, &sig, &None).is_err());
}

#[test]
fn protected_needs_server_approval() {
    let s = setup();
    let id = s.send(true);
    let to = Address::generate(&s.env);
    let sig = s.sign(&s.link, "claim", id, &to);
    assert!(s.app.try_claim(&id, &to, &sig, &None).is_err());
    let fake = s.sign(&s.link, "approve", id, &to);
    assert!(s.app.try_claim(&id, &to, &sig, &Some(fake)).is_err());
    let ok = s.sign(&s.server, "approve", id, &to);
    s.app.claim(&id, &to, &sig, &Some(ok));
    assert_eq!(s.usdc.balance(&to), 20);
}

#[test]
#[should_panic]
fn only_sender_can_cancel() {
    let s = setup();
    let id = s.send(false);
    s.env.set_auths(&[]);
    s.app.cancel(&id);
}
