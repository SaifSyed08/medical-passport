import { useTandem } from "./context";

export default function InterpretScreen() {
  const { tl } = useTandem();
  return (
    <>
      <header className="t-head">
        <h1 className="t-title">{tl("documents")}</h1>
      </header>
      <div className="t-body t-stagger" />
    </>
  );
}
