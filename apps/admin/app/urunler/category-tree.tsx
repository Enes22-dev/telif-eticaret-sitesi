import Link from "next/link";

// ============================================================
//  KATEGORI AGACI — dokuman 4
//
//  Urun ekraninin sol sutunu. Kategoriye tiklandiginda sagdaki
//  liste filtrelenir.
//
//  SUNUCU BILESENI ve baglantilarla calisir; JavaScript
//  gerektirmez. Secili kategori URL'de durur:
//    - sayfa yenilenince secim KAYBOLMAZ
//    - "bu kategorinin listesi" baglantisi paylasilabilir
//    - geri tusu beklendigi gibi calisir
//
//  Client state ile yazilsaydi ucu de kaybolurdu.
// ============================================================

export type TreeNode = {
  id: string;
  name: string;
  productCount: number;
  isActive: boolean;
  children: TreeNode[];
};

/** Filtre secimini korurken kategori degistiren adres uretir. */
function hrefFor(
  categoryId: string | null,
  query: string,
  includeArchived: boolean,
): string {
  const params = new URLSearchParams();
  if (categoryId) params.set("kategori", categoryId);
  if (query) params.set("q", query);
  if (includeArchived) params.set("arsiv", "1");
  const qs = params.toString();
  return qs ? `/urunler?${qs}` : "/urunler";
}

export function CategoryTree({
  nodes,
  selectedId,
  totalCount,
  query,
  includeArchived,
}: {
  nodes: TreeNode[];
  selectedId: string | null;
  /** "Tümü" satirinda gosterilecek toplam urun sayisi. */
  totalCount: number;
  query: string;
  includeArchived: boolean;
}) {
  function renderNode(node: TreeNode, depth: number) {
    const selected = node.id === selectedId;
    const hasChildren = node.children.length > 0;

    return (
      <li key={node.id}>
        <Link
          href={hrefFor(node.id, query, includeArchived)}
          className={`tree-item${depth === 0 ? " tree-item--parent" : ""}`}
          // aria-current="true": ekran okuyucu hangi kategorinin
          // acik oldugunu soyler. Gorsel isaret (altin cizgi)
          // tek basina yeterli degil.
          aria-current={selected ? "true" : undefined}
        >
          <span className="tree-mark" aria-hidden="true">
            {hasChildren ? "▸" : "·"}
          </span>

          <span className="min-w-0 truncate">
            {node.name}
            {!node.isActive && (
              <span
                className="ml-1.5 text-[0.625rem]"
                style={{ color: "var(--color-faint)" }}
              >
                (pasif)
              </span>
            )}
          </span>

          <span className="tree-count">{node.productCount}</span>
        </Link>

        {hasChildren && (
          <ul className="tree">
            {node.children.map((child) => renderNode(child, depth + 1))}
          </ul>
        )}
      </li>
    );
  }

  return (
    /*
      <details open> — mobilde katlanabilir panel (dokuman 42).
      Masaustunde summary gizli, panel her zaman acik (CSS).
      JavaScript'siz calisir; klavye ve ekran okuyucu destegi
      tarayicinin kendisinden gelir.
    */
    <details className="panel tree-panel" open>
      <summary>
        Kategoriler
        <span className="tree-count">{nodes.length}</span>
      </summary>

      <div className="panel-head" style={{ display: "flex" }}>
        <h2 className="panel-title">Kategoriler</h2>
      </div>

      <nav aria-label="Kategori filtresi">
        <ul className="tree">
          <li>
            <Link
              href={hrefFor(null, query, includeArchived)}
              className="tree-item tree-item--parent"
              aria-current={selectedId === null ? "true" : undefined}
            >
              <span className="tree-mark" aria-hidden="true">
                ◇
              </span>
              <span>Tümü</span>
              <span className="tree-count">{totalCount}</span>
            </Link>
          </li>

          {nodes.map((node) => renderNode(node, 0))}
        </ul>
      </nav>

      {nodes.length === 0 && (
        <p className="empty" style={{ padding: "1.25rem 1rem" }}>
          Henüz kategori yok.
        </p>
      )}
    </details>
  );
}
