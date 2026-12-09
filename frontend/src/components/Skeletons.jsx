// Скелетоны загрузки: повторяют форму карточек/строк, чтобы не было скачков вёрстки.
export function Skeleton({ width = '100%', height = 12, radius = 6, className = '', style }) {
  return (
    <span
      className={`skeleton ${className}`.trim()}
      style={{ width, height, borderRadius: radius, ...style }}
      aria-hidden="true"
    />
  );
}

function CardSkeletonBody() {
  return (
    <>
      <Skeleton width="42%" height={12} />
      <Skeleton width="78%" height={16} style={{ marginTop: 4 }} />
      <Skeleton width="100%" height={12} />
      <Skeleton width="62%" height={12} />
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 'auto', paddingTop: 18 }}>
        <Skeleton width={64} height={12} />
        <Skeleton width={82} height={20} radius={6} />
      </div>
    </>
  );
}

export function NoteCardSkeleton() {
  return (
    <div className="skeleton-card" style={{ minHeight: 150 }} aria-hidden="true">
      <CardSkeletonBody />
    </div>
  );
}

export function PinnedCardSkeleton() {
  return (
    <div className="skeleton-card skeleton-card--pinned" style={{ minHeight: 124 }} aria-hidden="true">
      <Skeleton width="38%" height={12} />
      <Skeleton width="68%" height={16} style={{ marginTop: 4 }} />
      <Skeleton width="100%" height={12} />
      <div style={{ marginTop: 'auto', paddingTop: 14 }}>
        <Skeleton width={72} height={12} />
      </div>
    </div>
  );
}

export function NotesGridSkeleton({ count = 6 }) {
  return (
    <div className="notes-grid" aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <NoteCardSkeleton key={index} />
      ))}
    </div>
  );
}

export function PinnedGridSkeleton({ count = 2 }) {
  return (
    <div className="pinned-grid" aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <PinnedCardSkeleton key={index} />
      ))}
    </div>
  );
}

export function ListRowsSkeleton({ count = 3 }) {
  return (
    <div className="list-rows" aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <div className="skeleton-row" key={index}>
          <Skeleton width={18} height={18} radius={4} />
          <div style={{ flex: 1 }}>
            <Skeleton width="34%" height={14} />
            <Skeleton width="64%" height={12} style={{ marginTop: 8 }} />
          </div>
          <Skeleton width={130} height={12} />
          <Skeleton width={100} height={36} radius={10} />
        </div>
      ))}
    </div>
  );
}

export function CategoryCardsSkeleton({ count = 4 }) {
  return (
    <div className="categories-grid" aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <div className="skeleton-card" style={{ minHeight: 160, padding: 20 }} key={index}>
          <div style={{ display: 'flex', gap: 12 }}>
            <Skeleton width={40} height={40} radius={10} />
            <div style={{ flex: 1 }}>
              <Skeleton width="42%" height={16} />
              <Skeleton width="66%" height={12} style={{ marginTop: 8 }} />
            </div>
          </div>
          <Skeleton width="52%" height={12} style={{ marginTop: 20 }} />
          <Skeleton width="46%" height={12} />
        </div>
      ))}
    </div>
  );
}

export function TagCloudSkeleton() {
  const widths = [112, 96, 88, 104, 78, 92];
  return (
    <div className="tag-cloud" aria-hidden="true">
      {widths.map((width, index) => (
        <Skeleton key={index} width={width} height={32} radius={999} />
      ))}
    </div>
  );
}
