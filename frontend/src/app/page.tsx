import { headers } from "next/headers";
import KalvettuHome from "@/components/home/KalvettuHome";
import TamilMarabuHome from "@/components/home/TamilMarabuHome";
import { isHubHost, requestHost } from "@/lib/site-host";

export default async function HomePage() {
  if (isHubHost(requestHost(await headers()))) {
    return <TamilMarabuHome />;
  }
  return <KalvettuHome />;
}
