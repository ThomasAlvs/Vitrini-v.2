export function IconeCarrinho({ noCarrinho }: { noCarrinho: boolean }) {
  return (
    <svg
      aria-hidden="true"
      className="h-5 w-5"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.75"
      viewBox="0 0 24 24"
    >
      <path d="M3 4h2l2.4 11h10.2L20 7.5H6" />
      <circle cx="9" cy="19.5" r="1.25" />
      <circle cx="16.5" cy="19.5" r="1.25" />
      {noCarrinho && <path d="m10 11 2 2 3.5-3.5" />}
    </svg>
  );
}
