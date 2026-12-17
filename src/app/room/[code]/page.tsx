import { RoomClient } from "@/components/room-client";
import { TopBar } from "@/components/top-bar";
import { getServerSession } from "@/lib/auth/server";

export default async function RoomPage({ params }: PageProps<"/room/[code]">) {
  const { code } = await params;
  const session = await getServerSession();
  const defaultName = session?.user?.name || session?.user?.email?.split("@")[0] || "";

  return (
    <div className="flex min-h-dvh flex-col">
      <TopBar />
      <RoomClient code={code} defaultName={defaultName} />
    </div>
  );
}
