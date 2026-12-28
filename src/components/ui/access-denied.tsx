export function AccessDenied({
  title = 'Немає доступу',
  detail,
}: {
  title?: string
  detail: string
}) {
  return (
    <div className="max-w-xl space-y-3 border-t border-border py-10">
      <h2 className="font-serif text-[1.7rem] font-medium">{title}</h2>
      <p className="text-sm text-muted-foreground">{detail}</p>
    </div>
  )
}
