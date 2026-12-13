import { NextResponse } from "next/server";
import { getStorageMode, readLocalStore } from "@/lib/server/store";

export async function GET() {
  const store = readLocalStore();
  const envPasscodeActive = Boolean(process.env.SHOP_ACCESS_PASSCODE);
  const claimed = Boolean(store.passcodeHash);
  return NextResponse.json({
    envPasscodeActive,
    claimed: envPasscodeActive || claimed,
    storageMode: getStorageMode(),
  });
}
