import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useRef, useState } from 'react'
import { usePreserveEdits } from '@/lib/unsaved-work'
import { useForm } from 'react-hook-form'
import { Link, useBlocker, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { z } from 'zod'
import { listAllRooms } from '@/api/accommodations'
import { AmenityPicker } from '@/components/accommodations/AmenityPicker'
import { AccommodationPhotoGallery } from '@/components/accommodations/AccommodationPhotoGallery'
import {
  PendingAccommodationPhotos,
  revokePendingPhotos,
  type PendingPhoto,
} from '@/components/accommodations/PendingAccommodationPhotos'
import { UnitHistory } from '@/components/accommodations/UnitHistory'
import { AccessDenied } from '@/components/ui/access-denied'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { LoadingState } from '@/components/ui/states'
import { Textarea } from '@/components/ui/textarea'
import { useAuth } from '@/hooks/useAuth'
import {
  useAdminAmenities,
  useAdminRoom,
  useAdminRooms,
  useAdminRoomType,
  useCreateAdminRoom,
  useCreateAdminRoomType,
  useUpdateAdminRoom,
  useUpdateAdminRoomType,
  useUploadAdminRoomTypeImage,
} from '@/hooks/useHotel'
import { assignedAmenityKeys, amenityKeysForSave, sameAmenityKeys, syncAmenitySelection } from '@/lib/amenities'
import { hasPermission } from '@/lib/permissions'
import {
  accommodationErrorMessage,
  accommodationTypeSlug,
  readPendingAccommodationTypeId,
  rememberPendingAccommodationTypeId,
  sameAccommodationNumber,
} from '@/lib/accommodation-editor'
import { sharedRoomTypeNotice } from '@/lib/accommodation-labels'
import { roomStatusLabel, roomTypeKindLabel } from '@/lib/labels'
import { canManageAccommodations } from '@/lib/roles'
import { cn } from '@/lib/utils'
import type { RoomStatus, RoomTypeKind } from '@/types'

const ROOM_STATUSES = ['AVAILABLE', 'MAINTENANCE', 'OUT_OF_ORDER', 'INACTIVE'] as const

const unitSchema = z.object({
  name: z.string().max(200, 'Назва задовга'),
  number: z.string().trim().min(1, 'Вкажіть номер').max(50, 'Номер задовгий'),
  roomTypeId: z.string(),
  floor: z.string(),
  status: z.enum(ROOM_STATUSES),
  active: z.enum(['yes', 'no']),
})

const emptyUnit: z.infer<typeof unitSchema> = {
  name: '',
  number: '',
  roomTypeId: '',
  floor: '',
  status: 'AVAILABLE',
  active: 'yes',
}

function listPath(kind: RoomTypeKind | null) {
  return kind === 'COTTAGE' ? '/admin/accommodations?tab=cottages' : '/admin/accommodations'
}

const KIND_CHOICES: { id: RoomTypeKind; label: string }[] = [
  { id: 'ROOM', label: roomTypeKindLabel.ROOM },
  { id: 'COTTAGE', label: roomTypeKindLabel.COTTAGE },
]

function parseKind(value: string | null): RoomTypeKind | null {
  if (value === 'ROOM' || value === 'COTTAGE') return value
  return null
}

export function AccommodationEditorPage() {
  const { id } = useParams()
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const isNew = !id
  const requestedKind = parseKind(params.get('kind'))
  const { user } = useAuth()
  const canRead = hasPermission(user, 'accommodations.read')
  const canWrite = canManageAccommodations(user)
  const room = useAdminRoom(id, { enabled: canRead })
  const amenityCatalog = useAdminAmenities()
  const create = useCreateAdminRoom()
  const createType = useCreateAdminRoomType()
  const update = useUpdateAdminRoom()
  const updateType = useUpdateAdminRoomType()
  const pending = create.isPending || createType.isPending || update.isPending || updateType.isPending
  const [guestName, setGuestName] = useState('')
  const [description, setDescription] = useState('')
  const [maxGuests, setMaxGuests] = useState('2')
  const [typeBaseline, setTypeBaseline] = useState<{ name: string; description: string; maxGuests: string } | null>(null)
  const [amenityBaseline, setAmenityBaseline] = useState<string[] | null>(isNew ? [] : null)
  const [selectedAmenities, setSelectedAmenities] = useState<string[] | null>(isNew ? [] : null)
  const [typeError, setTypeError] = useState<string | null>(null)
  const leaveReadyRef = useRef(false)
  const pendingTypeId = useRef<string | null>(isNew ? readPendingAccommodationTypeId(sessionStorage) : null)
  const createdRoomId = useRef<string | null>(null)
  const [pendingPhotos, setPendingPhotos] = useState<PendingPhoto[]>([])
  const [pendingPhotoErrors, setPendingPhotoErrors] = useState<string[]>([])
  const uploadImage = useUploadAdminRoomTypeImage()
  const pendingPhotosRef = useRef(pendingPhotos)
  pendingPhotosRef.current = pendingPhotos
  useEffect(() => {
    return () => revokePendingPhotos(pendingPhotosRef.current)
  }, [])
  const form = useForm<z.infer<typeof unitSchema>>({
    resolver: zodResolver(unitSchema),
    defaultValues: emptyUnit,
  })

  const item = room.data
  const assignedType = useAdminRoomType(item?.roomTypeId)
  const sharedUnits = useAdminRooms(
    { page: 1, limit: 1, roomTypeId: item?.roomTypeId },
    { enabled: Boolean(item?.roomTypeId) },
  )
  const sharedUnitCount = sharedUnits.isSuccess ? sharedUnits.data.pagination.total : null
  const kind = item ? (assignedType.data?.kind ?? requestedKind) : requestedKind
  const createTypeReady = Boolean(kind)
  const typeDirty = item
    ? Boolean(
        typeBaseline &&
          (guestName !== typeBaseline.name ||
            description !== typeBaseline.description ||
            maxGuests !== typeBaseline.maxGuests),
      )
    : guestName !== '' || description !== '' || maxGuests !== '2'
  const amenitiesDirty =
    amenityBaseline !== null && selectedAmenities !== null && !sameAmenityKeys(amenityBaseline, selectedAmenities)
  const dirty = form.formState.isDirty || typeDirty || amenitiesDirty
  usePreserveEdits(dirty)
  const dirtyRef = useRef(dirty)
  dirtyRef.current = dirty
  const blocker = useBlocker(() => !leaveReadyRef.current && dirtyRef.current)

  const roomId = item?.id
  useEffect(() => {
    if (!item || item.id !== roomId) return
    form.reset({
      name: item.name ?? '',
      number: item.number,
      roomTypeId: item.roomTypeId,
      floor: item.floor != null ? String(item.floor) : '',
      status: item.status,
      active: item.active ? 'yes' : 'no',
    })
    // Reload the saved unit once. A later refetch must not wipe text the administrator is editing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId])

  const loadedTypeId = assignedType.data?.id
  const loadedAmenityKeys = assignedAmenityKeys(assignedType.data)
  const loadedAmenitySig = loadedAmenityKeys === null ? null : loadedAmenityKeys.slice().sort().join('\u0001')
  useEffect(() => {
    if (!item || !assignedType.data || assignedType.data.id !== item.roomTypeId) return
    const next = {
      name: assignedType.data.name,
      description: assignedType.data.description ?? '',
      maxGuests: String(assignedType.data.maxGuests),
    }
    setGuestName(next.name)
    setDescription(next.description)
    setMaxGuests(next.maxGuests)
    setTypeBaseline(next)
    setTypeError(null)
  }, [assignedType.data, item, loadedTypeId])

  useEffect(() => {
    if (!item || !assignedType.data || assignedType.data.id !== item.roomTypeId) return
    const next = syncAmenitySelection({
      loadedKeys: loadedAmenityKeys,
      baseline: amenityBaseline,
      selected: selectedAmenities,
    })
    setAmenityBaseline(next.baseline)
    setSelectedAmenities(next.selected)
    // Re-run when the type or persisted keys change. Do not list the draft in deps or a refetch wipes it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item?.id, loadedTypeId, loadedAmenitySig])

  useEffect(() => {
    if (!dirty) return
    const onLeave = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', onLeave)
    return () => window.removeEventListener('beforeunload', onLeave)
  }, [dirty])

  if (!canRead) {
    return <AccessDenied detail="Картка розміщення доступна співробітникам із правом перегляду номерів і будиночків." />
  }
  if (isNew && !canWrite) {
    return <AccessDenied detail="Створення розміщення потребує права змінювати номери та будиночки." />
  }

  if (!isNew && room.isLoading) return <LoadingState />
  if (!isNew && (room.isError || !item)) {
    return (
      <div className="space-y-4">
        <Link to="/admin/accommodations" className="text-sm text-muted-foreground hover:text-foreground">
          ← Номери та будиночки
        </Link>
        <p className="text-sm">Не вдалося відкрити розміщення</p>
        <Button type="button" size="sm" variant="outline" onClick={() => void room.refetch()}>
          Спробувати ще раз
        </Button>
      </div>
    )
  }
  if (isNew && !requestedKind) {
    return (
      <div className="space-y-4">
        <Link to="/admin/accommodations" className="text-sm text-muted-foreground hover:text-foreground">
          ← Номери та будиночки
        </Link>
        <h1 className="font-serif text-[1.85rem] font-medium">Нове розміщення</h1>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button asChild>
            <Link to="/admin/accommodations/new?kind=ROOM">Додати номер</Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/admin/accommodations/new?kind=COTTAGE">Додати будиночок</Link>
          </Button>
        </div>
      </div>
    )
  }

  const title = item
    ? kind === 'COTTAGE'
      ? 'Редагувати будиночок'
      : 'Редагувати номер'
    : kind === 'COTTAGE'
      ? 'Новий будиночок'
      : 'Новий номер'

  return (
    <div className="mx-auto w-full max-w-3xl pb-8" data-accommodation-editor>
      <Link to={listPath(kind)} className="text-sm text-muted-foreground hover:text-foreground">
        ← Номери та будиночки
      </Link>
      <h1 className="mt-3 font-serif text-[1.85rem] font-medium">{title}</h1>
      <form
        className="mt-8 space-y-10"
        onSubmit={form.handleSubmit(async (values) => {
          if (!canWrite) {
            toast.error('Недостатньо прав для цієї дії')
            return
          }
          if (isNew && !kind) {
            setTypeError('Оберіть тип розміщення')
            return
          }
          const floorTrimmed = values.floor.trim()
          let floorValue: number | null = null
          if (floorTrimmed !== '') {
            const parsed = Number(floorTrimmed)
            if (!Number.isInteger(parsed)) {
              form.setError('floor', { message: 'Поверх має бути цілим числом' })
              return
            }
            floorValue = parsed
          }
          const type = item ? assignedType.data : undefined
          const editingType = Boolean(item && type)
          const guests = Number(maxGuests)
          if (!item || editingType) {
            if (!Number.isInteger(guests) || guests < 1) {
              setTypeError('Місткість має бути цілим числом від 1')
              return
            }
            if (editingType && !guestName.trim()) {
              setTypeError('Вкажіть назву для гостей')
              return
            }
            if (guestName.trim().length > 200) {
              setTypeError('Назва для гостей задовга')
              return
            }
            if (description.length > 4000) {
              setTypeError('Опис задовгий')
              return
            }
          }
          const nextGuestName = guestName.trim()
          const nextDescription = description.trim() ? description.trim() : null
          const nextAmenityKeys = amenityKeysForSave(item ? amenityBaseline : amenityBaseline ?? [], selectedAmenities)
          setTypeError(null)
          try {
            const payload = {
              name: values.name.trim() ? values.name.trim() : null,
              number: values.number,
              roomTypeId: item?.roomTypeId ?? '',
              floor: floorValue,
              status: values.status,
              active: values.active === 'yes',
            }
            if (item) {
              await update.mutateAsync({ id: item.id, input: payload })
              const guestFieldsChanged = Boolean(
                type &&
                  nextGuestName &&
                  (nextGuestName !== type.name ||
                    nextDescription !== (type.description ?? null) ||
                    guests !== type.maxGuests),
              )
              if (type && (guestFieldsChanged || nextAmenityKeys !== undefined)) {
                await updateType.mutateAsync({
                  id: type.id,
                  input: {
                    ...(guestFieldsChanged && nextGuestName
                      ? {
                          name: nextGuestName,
                          description: nextDescription,
                          maxGuests: guests,
                        }
                      : {}),
                    ...(nextAmenityKeys !== undefined ? { amenityKeys: nextAmenityKeys } : {}),
                  },
                })
              }
              toast.success('Збережено')
              leaveReadyRef.current = true
              navigate(listPath(kind))
            } else if (kind) {
              const typeName =
                nextGuestName || payload.name || `${roomTypeKindLabel[kind]} ${values.number.trim()}`
              const rooms = await listAllRooms()
              const rememberedId = pendingTypeId.current
              const linked = rememberedId ? rooms.find((room) => room.roomTypeId === rememberedId) : undefined
              if (linked) {
                pendingTypeId.current = null
                rememberPendingAccommodationTypeId(sessionStorage, null)
                leaveReadyRef.current = true
                navigate(`/admin/accommodations/${linked.id}/edit`)
                return
              }
              if (!createdRoomId.current && sameAccommodationNumber(rooms, values.number)) {
                form.setError('number', { message: 'Такий номер уже існує' })
                return
              }
              let typeId = rememberedId
              if (!typeId) {
                const createdType = await createType.mutateAsync({
                  name: typeName,
                  slug: accommodationTypeSlug(kind, values.number),
                  description: nextDescription,
                  kind,
                  maxGuests: guests,
                  active: values.active === 'yes',
                  ...(nextAmenityKeys !== undefined ? { amenityKeys: nextAmenityKeys } : {}),
                })
                typeId = createdType.id
                pendingTypeId.current = typeId
                rememberPendingAccommodationTypeId(sessionStorage, typeId)
              } else {
                await updateType.mutateAsync({
                  id: typeId,
                  input: {
                    name: typeName,
                    description: nextDescription,
                    kind,
                    maxGuests: guests,
                    active: values.active === 'yes',
                    ...(nextAmenityKeys !== undefined ? { amenityKeys: nextAmenityKeys } : {}),
                  },
                })
              }
              const created = createdRoomId.current
                ? { id: createdRoomId.current }
                : await create.mutateAsync({ ...payload, roomTypeId: typeId })
              createdRoomId.current = created.id
              const remaining: PendingPhoto[] = []
              for (const photo of pendingPhotosRef.current) {
                try {
                  await uploadImage.mutateAsync({ roomTypeId: typeId, file: photo.file })
                  URL.revokeObjectURL(photo.previewUrl)
                } catch {
                  remaining.push({ ...photo, error: 'Не вдалося завантажити. Спробуйте ще раз.' })
                }
              }
              setPendingPhotos(remaining)
              pendingTypeId.current = remaining.length > 0 ? typeId : null
              rememberPendingAccommodationTypeId(sessionStorage, remaining.length > 0 ? typeId : null)
              if (remaining.length > 0) {
                toast.error('Розміщення збережено. Деякі фото не завантажились — повторіть збереження.')
                return
              }
              toast.success('Збережено')
              leaveReadyRef.current = true
              navigate(`/admin/accommodations/${created.id}/edit`)
            }
          } catch (error) {
            toast.error(accommodationErrorMessage(error))
          }
        })}
      >
        <section className="space-y-4">
          <h2 className="font-serif text-2xl font-medium">Основна інформація</h2>
          <Field label="Назва" hint="Як одиницю видно в CRM">
            <Input disabled={!canWrite} {...form.register('name')} />
          </Field>
          <Field label="Номер / код" error={form.formState.errors.number?.message}>
            <Input disabled={!canWrite} {...form.register('number')} />
          </Field>
          <Field label="Тип розміщення">
            <div role="radiogroup" aria-label="Тип розміщення" data-accommodation-kind className="grid grid-cols-2 gap-2">
              {KIND_CHOICES.map((choice) => {
                const selected = kind === choice.id
                return (
                  <button
                    key={choice.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    disabled={!canWrite || !isNew}
                    className={cn(
                      'min-h-11 border px-3 text-sm',
                      selected ? 'border-foreground bg-foreground text-background' : 'border-border bg-background',
                    )}
                    onClick={() => {
                      if (!isNew) return
                      const next = new URLSearchParams(params)
                      next.set('kind', choice.id)
                      setParams(next, { replace: true })
                    }}
                  >
                    {choice.label}
                  </button>
                )
              })}
            </div>
            {item ? (
              <p className="mt-1 text-xs text-muted-foreground">
                Тип береться з категорії цього розміщення. Інші розміщення тут не вибираються.
              </p>
            ) : null}
          </Field>
          {item ? (
            <>
              <p className="text-sm text-muted-foreground">{sharedRoomTypeNotice(sharedUnitCount)}</p>
              <Field label="Назва для гостей" hint="Спільна для всіх розміщень цього типу">
                <Input
                  disabled={!canWrite || !assignedType.data}
                  value={guestName}
                  onChange={(event) => setGuestName(event.target.value)}
                />
              </Field>
              <Field label="Опис" hint="Спільний для всіх розміщень цього типу">
                <Textarea
                  disabled={!canWrite || !assignedType.data}
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                />
              </Field>
            </>
          ) : (
            <Field label="Назва для гостей" hint="Як розміщення видно гостям. Якщо порожнє, використовується назва або номер.">
              <Input disabled={!canWrite} value={guestName} onChange={(event) => setGuestName(event.target.value)} />
            </Field>
          )}
        </section>

        <section className="space-y-4">
          <h2 className="font-serif text-2xl font-medium">Місткість і стан</h2>
          <Field label="Місткість" hint={item ? 'Спільний максимум гостей для всіх розміщень цього типу' : 'Максимум гостей'}>
            <Input
              type="number"
              min={1}
              disabled={!canWrite || Boolean(item && !assignedType.data)}
              value={maxGuests}
              onChange={(event) => setMaxGuests(event.target.value)}
            />
          </Field>
          {typeError ? <p className="text-sm text-destructive">{typeError}</p> : null}
          {item && assignedType.isError ? (
            <p className="text-sm text-muted-foreground">
              Не вдалося завантажити опис і місткість. Назву, номер і стан усе одно можна зберегти.
            </p>
          ) : null}
          <AmenityPicker
            catalog={amenityCatalog.data ?? []}
            selected={selectedAmenities}
            disabled={!canWrite || selectedAmenities === null}
            loading={amenityCatalog.isLoading || Boolean(item && assignedType.isLoading)}
            error={
              amenityCatalog.isError
                ? 'Не вдалося завантажити зручності. Інші поля можна зберегти.'
                : null
            }
            onChange={setSelectedAmenities}
          />
          <Field label="Поверх" error={form.formState.errors.floor?.message} hint="Необовʼязково">
            <Input type="number" disabled={!canWrite} {...form.register('floor')} />
          </Field>
          <Field label="Статус">
            <Select
              value={form.watch('status')}
              onValueChange={(value: RoomStatus) => form.setValue('status', value, { shouldDirty: true })}
              disabled={!canWrite}
            >
              <SelectTrigger className="min-h-11 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ROOM_STATUSES.map((status) => (
                  <SelectItem key={status} value={status}>
                    {roomStatusLabel[status]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Активність">
            <Select
              value={form.watch('active')}
              onValueChange={(value: 'yes' | 'no') => form.setValue('active', value, { shouldDirty: true })}
              disabled={!canWrite}
            >
              <SelectTrigger className="min-h-11 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="yes">Активний</SelectItem>
                <SelectItem value="no">Вимкнений</SelectItem>
              </SelectContent>
            </Select>
          </Field>
        </section>

        <section className="space-y-8 pb-24">
          {item && assignedType.data ? (
            <AccommodationPhotoGallery roomTypeId={assignedType.data.id} canWrite={canWrite} />
          ) : (
            <PendingAccommodationPhotos
              photos={pendingPhotos}
              canWrite={canWrite}
              fileErrors={pendingPhotoErrors}
              onChange={setPendingPhotos}
              onFileErrors={setPendingPhotoErrors}
            />
          )}
          {item ? <UnitHistory roomId={item.id} /> : null}
        </section>

        <div className="sticky bottom-0 z-10 flex flex-col-reverse gap-2 border-t border-border bg-background py-3 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" className="min-h-11" onClick={() => navigate(listPath(kind))}>
            Скасувати
          </Button>
          <Button
            type="submit"
            className="min-h-11"
            disabled={!canWrite || pending || (isNew && !createTypeReady) || Boolean(item && assignedType.isLoading)}
            loading={pending}
          >
            Зберегти
          </Button>
        </div>
      </form>
      <ConfirmDialog
        open={blocker.state === 'blocked'}
        title="Є незбережені зміни"
        description="Якщо вийти зараз, зміни форми не збережуться."
        confirmLabel="Вийти без збереження"
        destructive
        onOpenChange={(open) => {
          if (!open && blocker.state === 'blocked') blocker.reset()
        }}
        onConfirm={() => {
          if (blocker.state === 'blocked') blocker.proceed()
        }}
      />
    </div>
  )
}
