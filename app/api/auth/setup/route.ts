import { NextRequest, NextResponse } from "next/server";
import {
  hashPasscode,
  isValidPartner,
  signSessionToken,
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
      return NextResponse.json({ error: "Select a valid partner (BILAL, USAMA, RANA)." }, { status: 400 });
    }
    if (typeof passcode !== "string" || passcode.trim().length < 6) {
      return NextResponse.json({ error: "Passcode must be at least 6 characters." }, { status: 400 });
    }

    if (process.env.SHOP_ACCESS_PASSCODE) {
      return NextResponse.json(
        { error: "Shop passcode is managed via server environment secret." },
        { status: 403 }
      );
    }

    const store = readLocalStore();
    if (store.passcodeHash) {
      return NextResponse.json(
        { error: "Shop security is already initialized. Please sign in." },
        { status: 409 }
      );
    }

    store.passcodeHash = hashPasscode(passcode.trim());
    appendAuditLog(store, partner, "SECURITY_SETUP", `${partner} initialized the shop passcode.`);
    writeLocalStore(store);

    const token = signSessionToken(partner);
    return NextResponse.json({ token, partner });
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }
}
