import { useState } from "react";

const creators = [
  {
    name: "Elmina Saksi",
    niche: "Livsstil & Hem",
    followers: "93k Instagram",
    image: "/elmina.jpg",
  },
  {
    name: "Christian (Team Dogracing)",
    niche: "Hundsport & Äventyr",
    followers: "500k TikTok | 200k IG",
    image: "teamdogracing.jpg",
  },
  {
    name: "Beata Nison",
    niche: "Loppis & Trädgård",
    followers: "50k Instagram",
    image: "/beata.jpg",
    mediakit: "Mediakit_Beata_Nison.pdf"
  },
  {
    name: "Therese Wickman",
    niche: "Familjeliv & Resor",
    followers: "120k Instagram",
    image: "/therese.jpg",
  },
  {
    name: "Klara Helander",
    niche: "Mode & Skönhet",
    followers: "80k Instagram",
    image: "/klara.jpg",
  },
  {
    name: "Johanna Bladh",
    niche: "Journalistik & Storytelling",
    followers: "60k Instagram",
    image: "/johanna.jpg",
  },
  {
    name: "Lina Paciello",
    niche: "Inredning & Hållbar livsstil",
    followers: "70k Instagram",
    image: "lina.jpg",
  }
];

export default function CreatorPage() {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");

  const filteredCreators = creators.filter(
    (c) =>
      c.name.toLowerCase().includes(search.toLowerCase()) &&
      (filter === "all" || c.niche.includes(filter))
  );

  return (
    <div style={{ padding: "20px", maxWidth: "600px", margin: "auto" }}>
      <h1 style={{ fontSize: "24px", fontWeight: "bold", marginBottom: "10px" }}>Hitta Kreatörer</h1>
      <input
        type="text"
        placeholder="Sök kreatör..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        style={{ width: "100%", padding: "8px", marginBottom: "10px" }}
      />
      <select onChange={(e) => setFilter(e.target.value)} style={{ width: "100%", padding: "8px", marginBottom: "20px" }}>
        <option value="all">Alla Nischer</option>
        <option value="Livsstil & Hem">Livsstil & Hem</option>
        <option value="Hundsport & Äventyr">Hundsport & Äventyr</option>
        <option value="Loppis & Trädgård">Loppis & Trädgård</option>
        <option value="Familjeliv & Resor">Familjeliv & Resor</option>
        <option value="Mode & Skönhet">Mode & Skönhet</option>
        <option value="Journalistik & Storytelling">Journalistik & Storytelling</option>
        <option value="Inredning & Hållbar livsstil">Inredning & Hållbar livsstil</option>
      </select>

      <div>
        {filteredCreators.map((creator, index) => (
          <div key={index} style={{ display: "flex", alignItems: "center", marginBottom: "15px", padding: "10px", border: "1px solid #ccc", borderRadius: "8px" }}>
            <img src={creator.image} alt={creator.name} style={{ width: "50px", height: "50px", borderRadius: "50%", marginRight: "10px" }} />
            <div>
              <h2 style={{ fontSize: "18px", margin: "0" }}>{creator.name}</h2>
              <p style={{ margin: "0", color: "#555" }}>{creator.niche}</p>
              <p style={{ margin: "0", fontSize: "14px", color: "#777" }}>{creator.followers}</p>
              {creator.mediakit && (
                <a href={creator.mediakit} download style={{ marginTop: "5px", display: "inline-block", padding: "5px 10px", background: "#007bff", color: "white", textDecoration: "none", borderRadius: "5px" }}>
                  Ladda ner Mediakit
                </a>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
