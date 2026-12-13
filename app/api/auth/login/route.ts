import { NextRequest, NextResponse } from "next/server";
import {
  isValidPartner,
  signSessionToken,
  verifyEnvPasscode,
  verifyPasscode,
} from "@/lib/server/auth";
import {
  appendAuditLog,
  readLocalStore,
  writeLocalStore,
} from "@/lib/server/store";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { partner, passcode } = body ?? {};

    if (!isValidPartner(partner)) {
      return NextResponse.json({ error: "Select a valid partner." }, { status: 400 });
    }
    if (typeof passcode !== "string" || !passcode) {
      return NextResponse.json({ error: "Passcode is required." }, { status: 400 });
    }

    const store = readLocalStore();
    const envActive = Boolean(process.env.SHOP_ACCESS_PASSCODE);

    let ok = false;
    if (envActive) {
      ok = verifyEnvPasscode(passcode);
    } else if (store.passcodeHash) {
      ok =
        verifyPasscode(passcode, store.passcodeHash) ||
        verifyPasscode(passcode.trim(), store.passcodeHash);
    } else {
      return NextResponse.json(
        { error: "Shop passcode not set up yet. Complete first-run setup." },
        { status: 403 }
      );
    }

    if (!ok) {
      return NextResponse.json({ error: "Incorrect passcode." }, { status: 401 });
    }

    appendAuditLog(store, partner, "LOGIN", `${partner} signed in.`);
    writeLocalStore(store);

    const token = signSessionToken(partner);
    return NextResponse.json({ token, partner });
  } catch {
    return NextResponse.json({ error: "Invalid login request." }, { status: 400 });
  }
}
