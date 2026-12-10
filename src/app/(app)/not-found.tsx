import Link from "next/link";

export default function NotFound() {
  return (
    <div className="empty">
      <h1>List not found</h1>
      <p className="muted">It may have been deleted, or it isn&apos;t yours.</p>
      <Link className="btn btn-primary" href="/">Back to my lists</Link>
    </div>
  );
}
