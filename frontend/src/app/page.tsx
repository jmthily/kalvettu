import { headers } from "next/headers";
import KalvettuHome from "@/components/home/KalvettuHome";
import TamilMarabuHome from "@/components/home/TamilMarabuHome";

function requestHost(headerStore: Headers) {
  return (
    headerStore.get("x-forwarded-host") ||
    headerStore.get("host") ||
    ""
  )
    .split(",")[0]
    .trim()
    .split(":")[0]
    .toLowerCase();
}

function isHubHost(host: string) {
  return host === "tamilmarabu.com" || host === "www.tamilmarabu.com";
}

export default async function HomePage() {
  const host = requestHost(await headers());
  if (isHubHost(host)) {
    return <TamilMarabuHome />;
  }
  return <KalvettuHome />;
}
