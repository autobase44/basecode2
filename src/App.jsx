import { Link, Route, Routes, useParams } from 'react-router-dom';

function Item() {
  const { id } = useParams();
  return <h1>Item {id}</h1>;
}

function Docs() {
  return <h2 id="install">Install</h2>;
}

function Home() {
  return (
    <nav>
      <Link to="/items/1">Item 1</Link> | <Link to="/docs">Docs</Link>
    </nav>
  );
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
