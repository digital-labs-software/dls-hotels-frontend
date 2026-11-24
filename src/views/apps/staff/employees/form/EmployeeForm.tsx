'use client'

import { useEffect, useState } from 'react'

import { useParams, useRouter, useSearchParams } from 'next/navigation'

import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import CardHeader from '@mui/material/CardHeader'
import Checkbox from '@mui/material/Checkbox'
import Chip from '@mui/material/Chip'
import CircularProgress from '@mui/material/CircularProgress'
import FormControl from '@mui/material/FormControl'
import Grid from '@mui/material/Grid'
import InputLabel from '@mui/material/InputLabel'
import MenuItem from '@mui/material/MenuItem'
import OutlinedInput from '@mui/material/OutlinedInput'
import Select from '@mui/material/Select'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'

import { Controller, useForm } from 'react-hook-form'
import { useSession } from 'next-auth/react'
import { toast } from 'react-toastify'

import type { Locale } from '@configs/i18n'
import type { DocumentType } from '@/types/apps/clientsTypes'
import { DOCUMENT_TYPE_LABELS, DOCUMENT_TYPES } from '@/types/apps/clientsTypes'
import type { Role } from '@/types/apps/staffTypes'
import { employeesApi, getStaffApiErrorMessage, rolesApi } from '@/libs/staffApi'
import { useSubscriptionAccess } from '@/contexts/subscriptionAccess'
import { getLocalizedUrl } from '@/utils/i18n'
import AppBreadcrumbs from '@/components/AppBreadcrumbs'
import { scrollToFirstInvalid } from '@/utils/scrollToFirstInvalid'
import { isCompleteDocument, useDocumentLookup } from '@/hooks/useDocumentLookup'
import { DocumentLookupAdornment, DocumentLookupHelper } from '@/components/document-lookup/DocumentLookupHelper'
import DateField, { todayIso } from '@/components/date-picker/DateField'

type FormValues = {
  firstName: string
  lastName: string
  email: string
  password: string
  documentType: DocumentType | ''
  documentNumber: string
  phone: string
  address: string
  birthDate: string
  jobTitle: string
  hireDate: string
  terminationDate: string
  roleIds: number[]
  primaryRoleId: number | ''
}

type Props = {
  uuid?: string
}

const toDateInput = (value?: string | null) => (value ? value.slice(0, 10) : '')

const EmployeeForm = ({ uuid }: Props) => {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { lang: locale } = useParams()
  const { data: session, status: sessionStatus } = useSession()
  const { canCreateEmployees, canEditEmployees, canViewEmployees, loaded: accessLoaded } = useSubscriptionAccess()
  const propertyId = session?.user?.propertyId ?? 1
  const canWrite = uuid ? canEditEmployees : canCreateEmployees
  const isView = searchParams.get('mode') === 'view' || (accessLoaded && !canWrite)
  const isEdit = Boolean(uuid) && !isView
  const [loading, setLoading] = useState(true)
  const [roles, setRoles] = useState<Role[]>([])

  const {
    control,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting }
  } = useForm<FormValues>({
    defaultValues: {
      firstName: '',
      lastName: '',
      email: '',
      password: '',
      documentType: uuid ? '' : 'DNI',
      documentNumber: '',
      phone: '',
      address: '',
      birthDate: '',
      jobTitle: '',
      hireDate: '',
      terminationDate: '',
      roleIds: [],
      primaryRoleId: ''
    }
  })

  const documentType = watch('documentType')
  const documentNumber = watch('documentNumber')
  const roleIds = watch('roleIds')
  const hireDate = watch('hireDate')
  const isDni = documentType === 'DNI'

  const dniLookup = useDocumentLookup('DNI', data => {
    const options = { shouldValidate: true, shouldDirty: true }

    if (data.firstName) setValue('firstName', data.firstName, options)
    if (data.lastName) setValue('lastName', data.lastName, options)
    if (data.birthDate) setValue('birthDate', data.birthDate, options)
  })

  useEffect(() => {
    if (sessionStatus === 'loading' || !accessLoaded) {
      return
    }

    if (!canViewEmployees) {
      router.replace(getLocalizedUrl('/apps/dashboard', locale as Locale))

      return
    }

    if (!uuid && !canCreateEmployees) {
      router.replace(getLocalizedUrl('/apps/staff', locale as Locale))

      return
    }

    const load = async () => {
      try {
        const catalog = await rolesApi.list(propertyId)

        setRoles(catalog)

        if (!uuid) {
          setLoading(false)

          return
        }

        const employee = await employeesApi.get(propertyId, uuid)
        const assignedIds = employee.roles.map(role => role.id)
        const primary = employee.roles.find(role => role.isPrimary)

        reset({
          firstName: employee.person.firstName,
          lastName: employee.person.lastName,
          email: employee.user?.email || employee.person.email || '',
          password: '',
          documentType: employee.person.documentType ?? '',
          documentNumber: employee.person.documentNumber ?? '',
          phone: employee.person.phone ?? '',
          address: employee.person.address ?? '',
          birthDate: toDateInput(employee.person.birthDate),
          jobTitle: employee.jobTitle ?? '',
          hireDate: toDateInput(employee.hireDate),
          terminationDate: toDateInput(employee.terminationDate),
          roleIds: assignedIds,
          primaryRoleId: primary?.id ?? assignedIds[0] ?? ''
        })
      } catch (error) {
        toast.error(getStaffApiErrorMessage(error, 'No se pudieron cargar los datos del empleado.'))
        router.replace(getLocalizedUrl('/apps/staff', locale as Locale))
      } finally {
        setLoading(false)
      }
    }

    load()
  }, [accessLoaded, canCreateEmployees, canEditEmployees, canViewEmployees, locale, propertyId, reset, router, sessionStatus, uuid])

  const goBack = () => {
    router.push(getLocalizedUrl('/apps/staff', locale as Locale))
  }

  const onSubmit = async (data: FormValues) => {
    if (isView) {
      return
    }

    const number = data.documentNumber.trim()
    const primaryRoleId = data.primaryRoleId === '' ? data.roleIds[0] : Number(data.primaryRoleId)

    try {
      const payload = {
        email: data.email.trim(),
        firstName: data.firstName.trim(),
        lastName: data.lastName.trim(),
        password: data.password.trim() || undefined,
        documentType: number ? data.documentType || null : null,
        documentNumber: number || null,
        phone: data.phone.trim() || null,
        address: data.address.trim() || null,
        birthDate: data.birthDate || null,
        jobTitle: data.jobTitle.trim() || null,
        hireDate: data.hireDate || null,
        terminationDate: data.terminationDate || null,
        roles: data.roleIds.map(roleId => ({
          roleId,
          isPrimary: roleId === primaryRoleId
        }))
      }

      if (isEdit && uuid) {
        await employeesApi.update(propertyId, uuid, payload)
        toast.success('Empleado actualizado.')
      } else {
        const created = await employeesApi.create(propertyId, payload)

        if (created.existingAccount) {
          toast.info(
            payload.password
              ? 'Empleado creado. Este correo ya tenía una cuenta en DLS Hotels: ingresará con su contraseña actual (o con Google); la contraseña que escribiste no se aplicó.'
              : 'Empleado creado. Este correo ya tenía una cuenta en DLS Hotels: ingresará con su contraseña actual (o con Google).',
            { autoClose: 10000 }
          )
        } else {
          toast.success('Empleado creado.')
        }
      }

      goBack()
    } catch (error) {
      toast.error(getStaffApiErrorMessage(error, 'No se pudo guardar el empleado.'))
    }
  }

  const title = isView ? 'Ver empleado' : isEdit ? 'Editar empleado' : 'Nuevo empleado'

  if (loading) {
    return (
      <div className='flex justify-center items-center p-10'>
        <CircularProgress size={32} />
      </div>
    )
  }

  return (
    <form
      onSubmit={event => {
        const form = event.currentTarget

        void handleSubmit(onSubmit, () => scrollToFirstInvalid(form))(event)
      }}
    >
      <Grid container spacing={6}>
        <Grid size={{ xs: 12 }}>
          <AppBreadcrumbs
            items={[
              { label: 'Personal', href: '/apps/staff' },
              { label: 'Empleados', href: '/apps/staff' }
            ]}
            title={title}
          />
        </Grid>

        <Grid size={{ xs: 12, md: 8 }} className='order-1 flex flex-col'>
            <Card className='flex-1'>
              <CardHeader title='Documento de identidad' />
              <CardContent>
                <Grid container spacing={5}>
                  <Grid size={{ xs: 12, sm: 4 }}>
                    <FormControl fullWidth>
                      <InputLabel id='employee-document-type'>Tipo de documento</InputLabel>
                      <Controller
                        name='documentType'
                        control={control}
                        render={({ field }) => (
                          <Select
                            {...field}
                            label='Tipo de documento'
                            labelId='employee-document-type'
                            disabled={isView || isSubmitting}
                            onChange={event => {
                              field.onChange(event)

                              if (event.target.value === 'DNI') {
                                const digits = documentNumber.replace(/\D/g, '').slice(0, 8)

                                if (digits !== documentNumber) setValue('documentNumber', digits)
                                dniLookup.lookup(digits)
                              } else {
                                dniLookup.reset()
                              }
                            }}
                          >
                            <MenuItem value=''>Sin documento</MenuItem>
                            {DOCUMENT_TYPES.map(item => (
                              <MenuItem key={item} value={item}>
                                {DOCUMENT_TYPE_LABELS[item]}
                              </MenuItem>
                            ))}
                          </Select>
                        )}
                      />
                    </FormControl>
                  </Grid>
                  <Grid size={{ xs: 12, sm: 8 }}>
                    <Controller
                      name='documentNumber'
                      control={control}
                      rules={{
                        maxLength: { value: 20, message: 'Máximo 20 caracteres.' },
                        validate: value => {
                          const number = value.trim()

                          if (!number) return true
                          if (!documentType) return 'Selecciona el tipo de documento.'

                          if (documentType === 'DNI' && !isCompleteDocument('DNI', number)) {
                            return 'El DNI debe tener 8 dígitos.'
                          }

                          return true
                        }
                      }}
                      render={({ field }) => (
                        <TextField
                          {...field}
                          fullWidth
                          autoFocus={!uuid && !isView}
                          label='Número de documento'
                          placeholder={isDni ? '70000002' : 'Número de documento'}
                          disabled={isView || isSubmitting}
                          onChange={event => {
                            const value = isDni ? event.target.value.replace(/\D/g, '').slice(0, 8) : event.target.value

                            field.onChange(value)
                            if (isDni) dniLookup.lookup(value)
                          }}
                          error={Boolean(errors.documentNumber)}
                          helperText={
                            errors.documentNumber?.message ??
                            (isDni && dniLookup.status === 'idle' && !isView ? (
                              'Al completar los 8 dígitos se cargan los datos de RENIEC.'
                            ) : (
                              <DocumentLookupHelper lookup={dniLookup} />
                            ))
                          }
                          slotProps={{
                            htmlInput: isDni ? { inputMode: 'numeric' } : undefined,
                            input:
                              isDni && !isView
                                ? {
                                    endAdornment: (
                                      <DocumentLookupAdornment
                                        lookup={dniLookup}
                                        canSearch={isCompleteDocument('DNI', documentNumber)}
                                        onSearch={() => dniLookup.lookup(documentNumber, { force: true })}
                                      />
                                    )
                                  }
                                : undefined
                          }}
                        />
                      )}
                    />
                  </Grid>
                </Grid>
              </CardContent>
            </Card>
        </Grid>

        <Grid size={{ xs: 12 }} className='order-2 md:order-3'>
            <Card>
              <CardHeader title='Datos personales' />
              <CardContent>
                <Grid container spacing={5}>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <Controller
                      name='firstName'
                      control={control}
                      rules={{
                        required: 'El nombre es obligatorio.',
                        maxLength: { value: 100, message: 'Máximo 100 caracteres.' }
                      }}
                      render={({ field }) => (
                        <TextField
                          {...field}
                          fullWidth
                          label='Nombres'
                          placeholder='Juan'
                          disabled={isView || isSubmitting}
                          {...(errors.firstName && { error: true, helperText: errors.firstName.message })}
                        />
                      )}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <Controller
                      name='lastName'
                      control={control}
                      rules={{
                        required: 'Los apellidos son obligatorios.',
                        maxLength: { value: 100, message: 'Máximo 100 caracteres.' }
                      }}
                      render={({ field }) => (
                        <TextField
                          {...field}
                          fullWidth
                          label='Apellidos'
                          placeholder='Pérez'
                          disabled={isView || isSubmitting}
                          {...(errors.lastName && { error: true, helperText: errors.lastName.message })}
                        />
                      )}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <Controller
                      name='phone'
                      control={control}
                      rules={{ maxLength: { value: 20, message: 'Máximo 20 caracteres.' } }}
                      render={({ field }) => (
                        <TextField
                          {...field}
                          fullWidth
                          label='Teléfono'
                          placeholder='987654321'
                          disabled={isView || isSubmitting}
                          {...(errors.phone && { error: true, helperText: errors.phone.message })}
                        />
                      )}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <Controller
                      name='jobTitle'
                      control={control}
                      rules={{ maxLength: { value: 100, message: 'Máximo 100 caracteres.' } }}
                      render={({ field }) => (
                        <TextField
                          {...field}
                          fullWidth
                          label='Cargo'
                          placeholder='Recepcionista'
                          disabled={isView || isSubmitting}
                          {...(errors.jobTitle && { error: true, helperText: errors.jobTitle.message })}
                        />
                      )}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 4 }}>
                    <Controller
                      name='birthDate'
                      control={control}
                      render={({ field }) => (
                        <DateField
                          value={field.value}
                          onChange={field.onChange}
                          onBlur={field.onBlur}
                          name={field.name}
                          fullWidth
                          clearable
                          yearDropdown
                          maxDate={todayIso()}
                          label='Fecha de nacimiento'
                          disabled={isView || isSubmitting}
                        />
                      )}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 8 }}>
                    <Controller
                      name='address'
                      control={control}
                      render={({ field }) => (
                        <TextField
                          {...field}
                          fullWidth
                          label='Dirección'
                          placeholder='Av. Principal 123'
                          disabled={isView || isSubmitting}
                        />
                      )}
                    />
                  </Grid>
                </Grid>
              </CardContent>
            </Card>
        </Grid>

        <Grid size={{ xs: 12, md: 4 }} className='order-3 md:order-2 flex flex-col'>
          <Card className='flex-1'>
            <CardHeader title='Fechas laborales' />
            <CardContent className='flex flex-col gap-5'>
              <Controller
                name='hireDate'
                control={control}
                render={({ field }) => (
                  <DateField
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    name={field.name}
                    fullWidth
                    clearable
                    yearDropdown
                    label='Fecha de ingreso'
                    disabled={isView || isSubmitting}
                  />
                )}
              />
              <Controller
                name='terminationDate'
                control={control}
                render={({ field }) => (
                  <DateField
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    name={field.name}
                    fullWidth
                    clearable
                    yearDropdown
                    minDate={hireDate || undefined}
                    label='Fecha de salida'
                    disabled={isView || isSubmitting}
                  />
                )}
              />
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12 }} className='order-4'>
          <Card>
            <CardHeader title='Acceso y roles' />
            <CardContent>
              <Grid container spacing={5}>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <Controller
                    name='email'
                    control={control}
                    rules={{
                      required: 'El correo es obligatorio.',
                      maxLength: { value: 100, message: 'Máximo 100 caracteres.' },
                      validate: value =>
                        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()) || 'Ingresa un correo válido.'
                    }}
                    render={({ field }) => (
                      <TextField
                        {...field}
                        fullWidth
                        type='email'
                        label='Correo de acceso'
                        placeholder='juan.perez@gmail.com'
                        disabled={isView || isSubmitting}
                        {...(errors.email && { error: true, helperText: errors.email.message })}
                      />
                    )}
                  />
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <Controller
                    name='password'
                    control={control}
                    rules={{
                      maxLength: { value: 100, message: 'Máximo 100 caracteres.' },
                      validate: value =>
                        !value.trim() || value.trim().length >= 8 || 'Mínimo 8 caracteres.'
                    }}
                    render={({ field }) => (
                      <TextField
                        {...field}
                        fullWidth
                        type='password'
                        label={isEdit ? 'Nueva contraseña (opcional)' : 'Contraseña (opcional)'}
                        placeholder='Si se omite, solo podrá entrar con Google'
                        disabled={isView || isSubmitting}
                        helperText={
                          isEdit || isView
                            ? undefined
                            : 'Si el correo ya tiene cuenta en DLS Hotels, conservará su contraseña actual.'
                        }
                        {...(errors.password && { error: true, helperText: errors.password.message })}
                      />
                    )}
                  />
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <FormControl fullWidth>
                    <InputLabel id='employee-roles'>Roles</InputLabel>
                    <Controller
                      name='roleIds'
                      control={control}
                      render={({ field }) => (
                        <Select
                          {...field}
                          multiple
                          label='Roles'
                          labelId='employee-roles'
                          input={<OutlinedInput label='Roles' />}
                          disabled={isView || isSubmitting}
                          onChange={event => {
                            const value = event.target.value as number[]

                            field.onChange(value)

                            if (value.length === 0) {
                              setValue('primaryRoleId', '')
                            } else if (!value.includes(Number(watch('primaryRoleId')))) {
                              setValue('primaryRoleId', value[0])
                            }
                          }}
                          renderValue={selected => (
                            <div className='flex flex-wrap gap-1'>
                              {(selected as number[]).map(id => {
                                const role = roles.find(item => item.id === id)

                                return role ? <Chip key={id} size='small' label={role.name} /> : null
                              })}
                            </div>
                          )}
                        >
                          {roles.map(role => (
                            <MenuItem key={role.uuid} value={role.id}>
                              <Checkbox checked={roleIds.includes(role.id)} />
                              {role.name}
                            </MenuItem>
                          ))}
                        </Select>
                      )}
                    />
                  </FormControl>
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <FormControl fullWidth>
                    <InputLabel id='employee-primary-role'>Rol principal</InputLabel>
                    <Controller
                      name='primaryRoleId'
                      control={control}
                      render={({ field }) => (
                        <Select
                          {...field}
                          label='Rol principal'
                          labelId='employee-primary-role'
                          disabled={isView || isSubmitting || roleIds.length === 0}
                        >
                          {roles
                            .filter(role => roleIds.includes(role.id))
                            .map(role => (
                              <MenuItem key={role.uuid} value={role.id}>
                                {role.name}
                              </MenuItem>
                            ))}
                        </Select>
                      )}
                    />
                  </FormControl>
                </Grid>
              </Grid>
            </CardContent>
            <div className='flex flex-wrap justify-end gap-4 border-bs px-6 py-5'>
              <Button variant='outlined' color='secondary' type='button' onClick={goBack}>
                Volver
              </Button>
              {!isView ? (
                <Button variant='contained' type='submit' disabled={isSubmitting}>
                  {isSubmitting ? <CircularProgress size={20} color='inherit' /> : isEdit ? 'Guardar' : 'Guardar empleado'}
                </Button>
              ) : null}
            </div>
          </Card>
        </Grid>
      </Grid>
    </form>
  )
}

export default EmployeeForm
