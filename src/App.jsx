import { Link, Route, Routes, useParams } from "react-router";

function Home() {
  return (
    <main>
      <h1>Minimal app</h1>
      <nav>
        <Link to="/items/1">Item 1</Link> <Link to="/docs">Docs</Link>
      </nav>
    </main>
  );
}

function Item() {
  const { id } = useParams();
  return <h1>Item {id}</h1>;
}

function Docs() {
  return <h2 id="install">Install</h2>;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/items/:id" element={<Item />} />
      <Route path="/docs" element={<Docs />} />
    </Routes>
  );
}
