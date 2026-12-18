import { Decrypter, Encrypter } from "age-encryption";

// Encryption to the owner's PUBLIC age key (ADR 0008). The server never holds a decryption key; `decryptBackup`
// exists for the restore runbook and the tests, which use a throwaway key.
export async function encryptBackup(plain: Uint8Array, publicKey: string): Promise<Uint8Array> {
  const encrypter = new Encrypter();
  encrypter.addRecipient(publicKey);
  return encrypter.encrypt(plain);
}

export async function decryptBackup(encrypted: Uint8Array, identity: string): Promise<Uint8Array> {
  const decrypter = new Decrypter();
  decrypter.addIdentity(identity);
  return decrypter.decrypt(encrypted, "uint8array");
}
