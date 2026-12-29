import { notFound } from "next/navigation";
import { Suspense } from "react";
import { TalkRoom } from "@/components/talk-room";
import { getTalk } from "@/lib/talks";

type Props = { params: Promise<{ code: string }> };

async function Room({ params }: Props) {
  const talk = await getTalk((await params).code);
  if (!talk) notFound();
  return <TalkRoom initial={talk} />;
}

export default function TalkPage(props: Props) {
  return (
    <Suspense fallback={<main className="page" aria-busy="true" />}>
      <Room {...props} />
    </Suspense>
  );
}
