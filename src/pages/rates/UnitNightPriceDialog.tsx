import { useEffect, useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { useSetUnitNightPrice } from '@/hooks/useHotel'
import { ApiError } from '@/lib/api-error'
import { nightPriceDraft } from '@/lib/current-prices'
import { errorMessage } from '@/lib/errors'
import { formatDateShort, formatWeekday, normalizeMoneyString } from '@/lib/format'
import type { CurrentPriceNight } from '@/types'

export function UnitNightPriceDialog({
  unitName,
  roomId,
  night,
  onOpenChange,
  onOccupied,
}: {
  unitName: string
  roomId: string
  night: CurrentPriceNight | null
  onOpenChange: (open: boolean) => void
  onOccupied: (message: string) => void
}) {
  const save = useSetUnitNightPrice()
  const [price, setPrice] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setPrice(night ? nightPriceDraft(night) : '')
    setError(null)
  }, [night])

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (!night) return
    const amount = normalizeMoneyString(price)
    if (!amount) {
      setError('Вкажіть невідʼємне число з не більше ніж двома знаками після коми.')
      return
    }
    try {
      await save.mutateAsync({ roomId, night: night.date, price: amount })
      onOpenChange(false)
    } catch (caught) {
      const message = errorMessage(caught)
      if (caught instanceof ApiError && caught.code === 'PRICE_NIGHT_OCCUPIED') {
        onOccupied(message)
        onOpenChange(false)
        return
      }
      setError(message)
    }
  }

  return (
    <Dialog open={night !== null} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Ціна за ніч</DialogTitle>
          <DialogDescription>
            {unitName}
            {night ? ` · ${formatWeekday(night.date)}, ${formatDateShort(night.date)}` : ''}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="space-y-1 text-sm">
            <p className="text-muted-foreground">Одиниця</p>
            <p className="font-medium break-words">{unitName}</p>
            <p className="text-muted-foreground">Дата</p>
            <p className="font-medium">{night ? `${formatWeekday(night.date)}, ${formatDateShort(night.date)}` : ''}</p>
          </div>
          <Field label="Ціна за ніч, ₴" htmlFor="unit-night-price" error={error ?? undefined}>
            <Input
              id="unit-night-price"
              inputMode="decimal"
              autoComplete="off"
              value={price}
              onChange={(event) => {
                setPrice(event.target.value)
                setError(null)
              }}
            />
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Скасувати
            </Button>
            <Button type="submit" disabled={save.isPending}>
              Зберегти
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
