'use client'

import { useEffect, useState } from 'react'

import Autocomplete from '@mui/material/Autocomplete'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import CircularProgress from '@mui/material/CircularProgress'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'

import type { Guest } from '@/types/apps/clientsTypes'
import type { ReservationRoom } from '@/types/apps/frontDeskTypes'
import { guestFullName } from '@/types/apps/frontDeskTypes'
import CreateGuestDialog from './CreateGuestDialog'
import { reservationsApi } from '@/libs/reservationsApi'

export type SlotDraft = {
  guestId: number | null
  reservationGuestId: number | null
  label: string
}

export const personLabel = (guest: { firstName: string; lastName: string }) =>
  !guest.lastName || guest.lastName === '—' ? guest.firstName : `${guest.firstName} ${guest.lastName}`

export const slotsFromLine = (line: ReservationRoom): SlotDraft[] => {
  const count = Math.max(line.adults + line.children, 1)
  const ordered = [...(line.guests ?? [])].sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary) || a.id - b.id)

  return Array.from({ length: count }, (_, index) => {
    const guest = ordered[index]

    return {
      guestId: guest?.guestId ?? null,
      reservationGuestId: guest?.id ?? null,
      label: guest ? personLabel(guest) : ''
    }
  })
}

const RoomPersonSlot = ({
  propertyId,
  role,
  value,
  disabled,
  takenIds,
  onAssign,
  onClear
}: {
  propertyId: number
  role: string
  value: SlotDraft
  disabled?: boolean
  takenIds: number[]
  onAssign: (guest: Guest) => void
  onClear: () => void
}) => {
  const [inputValue, setInputValue] = useState('')
  const [options, setOptions] = useState<Guest[]>([])
  const [loading, setLoading] = useState(false)
  const [searched, setSearched] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [listOpen, setListOpen] = useState(false)
  const filled = Boolean(value.guestId || value.label)
  const typed = inputValue.trim()
  const notFound = searched === typed && typed.length >= 2 && !loading && options.length === 0 && !disabled
  const showOptions = listOpen && options.length > 0

  const placeGuest = (guest: Guest) => {
    setInputValue('')
    setCreateOpen(false)
    onAssign(guest)
  }

  useEffect(() => {
    const query = inputValue.trim()

    if (query.length < 2 || disabled || filled) {
      setOptions([])
      setSearched('')

      return
    }

    const timeout = setTimeout(async () => {
      setLoading(true)

      try {
        const page = await reservationsApi.searchGuests(propertyId, query, 8)

        setOptions(page.data)
        setSearched(query)
      } catch {
        setOptions([])
        setSearched(query)
      } finally {
        setLoading(false)
      }
    }, 300)

    return () => clearTimeout(timeout)
  }, [disabled, filled, inputValue, propertyId])

  if (filled) {
    return (
      <div className='flex flex-col gap-1'>
        <Typography variant='caption' color='text.secondary'>
          {role}
        </Typography>
        <Chip label={value.label} disabled={disabled} onDelete={disabled ? undefined : onClear} />
      </div>
    )
  }

  const isAssigned = (guest: Guest) => takenIds.some(id => Number(id) === Number(guest.id))

  return (
    <>
      <div className='flex flex-col gap-1'>
        <div className='flex items-stretch gap-2'>
          <Autocomplete
            className='min-is-0 flex-1'
            fullWidth
            size='small'
            open={showOptions}
            onOpen={() => setListOpen(true)}
            onClose={() => setListOpen(false)}
            options={options}
            loading={loading}
            disabled={disabled}
            filterOptions={items => items}
            getOptionLabel={guest => guestFullName(guest.person.firstName, guest.person.lastName)}
            getOptionDisabled={isAssigned}
            inputValue={inputValue}
            onInputChange={(_, next, reason) => {
              if (reason === 'input' || reason === 'clear') setInputValue(next)
            }}
            onChange={(_, guest) => {
              if (!guest || isAssigned(guest)) return

              placeGuest(guest)
              setListOpen(false)
            }}
            slotProps={{
              popper: { placement: 'bottom-start' },
              paper: { sx: { width: '100%', minWidth: 0, boxSizing: 'border-box' } }
            }}
            renderOption={(props, guest) => (
              <li {...props} key={guest.uuid}>
                <div className='flex flex-col'>
                  <Typography>{guestFullName(guest.person.firstName, guest.person.lastName)}</Typography>
                  <Typography variant='caption' color='text.secondary'>
                    {isAssigned(guest) ? 'Ya está en esta habitación' : guest.person.documentNumber || 'Sin documento'}
                  </Typography>
                </div>
              </li>
            )}
            renderInput={params => (
              <TextField
                {...params}
                label={role}
                placeholder='Nombre o DNI'
                slotProps={{
                  input: {
                    ...params.InputProps,
                    endAdornment: (
                      <>
                        {loading ? <CircularProgress color='inherit' size={16} /> : null}
                        {params.InputProps.endAdornment}
                      </>
                    )
                  }
                }}
              />
            )}
          />
          {notFound ? (
            <Button
              className='shrink-0 self-stretch'
              size='small'
              variant='outlined'
              onMouseDown={event => event.preventDefault()}
              onClick={() => setCreateOpen(true)}
            >
              Agregar
            </Button>
          ) : null}
        </div>
        {notFound ? (
          <Typography variant='caption' color='text.secondary'>
            Sin coincidencias
          </Typography>
        ) : null}
      </div>
      <CreateGuestDialog
        open={createOpen}
        propertyId={propertyId}
        initialQuery={typed}
        onClose={() => setCreateOpen(false)}
        onCreated={placeGuest}
      />
    </>
  )
}

export default RoomPersonSlot
