import { generateClientKeys, computeClientProof, verifyServerProof } from "./srp";
import { SRP_LOGIN, SRP_VERIFY } from "../api";

export async function srpSignIn<User>(email: string, password: string): Promise<User> {
  const { publicKey, privateKey } = generateClientKeys();

  const loginReq = SRP_LOGIN(email, publicKey);
  const loginRes = await fetch(loginReq.url, loginReq.options);
  if (!loginRes.ok) {
    const body = await loginRes.json().catch(() => null);
    throw new Error(body?.reason || "Login failed. Please check your credentials.");
  }
  const { serverPublicKey, salt } = await loginRes.json();

  const { proof, sharedSecret } = await computeClientProof(privateKey, publicKey, serverPublicKey, salt, email, password);

  const verifyReq = SRP_VERIFY(proof);
  const verifyRes = await fetch(verifyReq.url, verifyReq.options);
  if (!verifyRes.ok) {
    throw new Error("Authentication failed. Please check your credentials.");
  }
  const { serverProof, user } = await verifyRes.json();

  if (!(await verifyServerProof(publicKey, proof, sharedSecret, serverProof))) {
    throw new Error("Server verification failed.");
  }
  return user;
}
