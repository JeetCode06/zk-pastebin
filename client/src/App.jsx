import { BrowserRouter, Routes, Route, Link } from "react-router-dom";
import Create from "./pages/Create.jsx";
import View from "./pages/View.jsx";

export default function App() {
  return (
    <BrowserRouter>
      <header><Link to="/">Zero-Knowledge Pastebin</Link></header>
      <main>
        <Routes>
          <Route path="/" element={<Create />} />
          <Route path="/p/:id" element={<View />} />
          <Route path="*" element={<p>Page not found.</p>} />
        </Routes>
      </main>
    </BrowserRouter>
  );
}