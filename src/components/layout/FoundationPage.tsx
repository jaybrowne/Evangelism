type FoundationPageProps = {
  title: string;
};

export function FoundationPage({ title }: FoundationPageProps) {
  return (
    <section className="page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">WORKSPACE</p>
          <h1>{title}</h1>
        </div>
      </div>
      <div className="empty-panel">
        <span className="empty-icon" aria-hidden="true">↗</span>
        <h2>Foundation in progress</h2>
        <p>
          This area is reserved for the approved workflow. It will be connected after the
          Google Sheets test workbook and OAuth setup are ready.
        </p>
      </div>
    </section>
  );
}
