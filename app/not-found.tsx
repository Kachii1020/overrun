import Link from "next/link";

export default function NotFound() {
  return (
    <main className="page">
      <h1>No talk at this link</h1>
      <p className="lede">Check that the whole link was copied, or start a new talk.</p>
      <Link className="button" href="/">
        Start a new talk
      </Link>
    </main>
  );
}
