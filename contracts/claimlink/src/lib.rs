#![no_std]
use soroban_sdk::{
    contract, contracterror, contractimpl, contracttype, panic_with_error, token, xdr::ToXdr,
    Address, Bytes, BytesN, Env, Symbol,
};

// Ledgers close roughly every 5 seconds, so this is about 30 days.
const TTL: u32 = 518_400;

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum Error {
    BadAmount = 1,
    NotFound = 2,
    ApprovalRequired = 3,
}

#[contracttype]
#[derive(Clone)]
pub enum Key {
    Approver,
    NextId,
    Payment(u64),
}

#[contracttype]
#[derive(Clone)]
pub struct Payment {
    pub sender: Address,
    pub token: Address,
    pub amount: i128,
    pub link_key: BytesN<32>,
    pub protected: bool,
}

#[contract]
pub struct ClaimLink;

#[contractimpl]
impl ClaimLink {
    /// `approver` is the public key of the server that checks the email code.
    pub fn __constructor(env: Env, approver: BytesN<32>) {
        env.storage().instance().set(&Key::Approver, &approver);
    }

    pub fn send(
        env: Env,
        sender: Address,
        token: Address,
        amount: i128,
        link_key: BytesN<32>,
        protected: bool,
    ) -> u64 {
        sender.require_auth();
        if amount <= 0 {
            panic_with_error!(&env, Error::BadAmount);
        }
        let id: u64 = env.storage().instance().get(&Key::NextId).unwrap_or(0);
        env.storage().instance().set(&Key::NextId, &(id + 1));
        env.storage().instance().extend_ttl(TTL, TTL);

        token::Client::new(&env, &token).transfer(
            &sender,
            &env.current_contract_address(),
            &amount,
        );

        let key = Key::Payment(id);
        let payment = Payment { sender, token, amount, link_key, protected };
        env.storage().persistent().set(&key, &payment);
        env.storage().persistent().extend_ttl(&key, TTL, TTL);
        id
    }

    /// The exact bytes that must be signed. `kind` is "claim" (link key)
    /// or "approve" (server key).
    pub fn message(env: Env, kind: Symbol, id: u64, to: Address) -> Bytes {
        (kind, env.current_contract_address(), id, to).to_xdr(&env)
    }

    pub fn claim(
        env: Env,
        id: u64,
        to: Address,
        link_sig: BytesN<64>,
        approval: Option<BytesN<64>>,
    ) {
        let payment = Self::get(env.clone(), id);

        let msg = Self::message(env.clone(), Symbol::new(&env, "claim"), id, to.clone());
        env.crypto().ed25519_verify(&payment.link_key, &msg, &link_sig);

        if payment.protected {
            let Some(sig) = approval else {
                panic_with_error!(&env, Error::ApprovalRequired);
            };
            let approver: BytesN<32> = env.storage().instance().get(&Key::Approver).unwrap();
            let msg = Self::message(env.clone(), Symbol::new(&env, "approve"), id, to.clone());
            env.crypto().ed25519_verify(&approver, &msg, &sig);
        }

        Self::pay_out(&env, id, &payment, &to);
    }

    pub fn cancel(env: Env, id: u64) {
        let payment = Self::get(env.clone(), id);
        payment.sender.require_auth();
        Self::pay_out(&env, id, &payment, &payment.sender);
    }

    pub fn get(env: Env, id: u64) -> Payment {
        match env.storage().persistent().get(&Key::Payment(id)) {
            Some(p) => p,
            None => panic_with_error!(&env, Error::NotFound),
        }
    }

    // Removing the record first means money can only leave once.
    fn pay_out(env: &Env, id: u64, payment: &Payment, to: &Address) {
        env.storage().persistent().remove(&Key::Payment(id));
        token::Client::new(env, &payment.token).transfer(
            &env.current_contract_address(),
            to,
            &payment.amount,
        );
    }
}

#[cfg(test)]
mod test;
