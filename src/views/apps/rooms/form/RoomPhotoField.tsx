'use client'

import { useEffect, useState } from 'react'

import Button from '@mui/material/Button'
import Typography from '@mui/material/Typography'
import { styled } from '@mui/material/styles'
import type { BoxProps } from '@mui/material/Box'
import { useDropzone } from 'react-dropzone'

import CustomAvatar from '@core/components/mui/Avatar'
import AppReactDropzone from '@/libs/styles/AppReactDropzone'
import { ROOM_PHOTO_THUMB, cloudinaryTransformedUrl } from '@/libs/cloudinary'
import { validateRoomPhotoFile } from '@/libs/uploadsApi'

const Dropzone = styled(AppReactDropzone)<BoxProps>(({ theme }) => ({
  '& .dropzone': {
    minHeight: 'unset',
    padding: theme.spacing(6)
  }
}))

type Props = {
  photoUrl: string | null
  label?: string
  disabled?: boolean
  onFileChange: (file: File | null) => void
  onRemove: () => void
  onInvalidFile: (message: string) => void
}

const RoomPhotoField = ({
  photoUrl,
  label = 'Foto de la habitación',
  disabled,
  onFileChange,
  onRemove,
  onInvalidFile
}: Props) => {
  const [file, setFile] = useState<File | null>(null)
  const [localPreview, setLocalPreview] = useState<string | null>(null)
  const previewUrl = localPreview || cloudinaryTransformedUrl(photoUrl, ROOM_PHOTO_THUMB)

  useEffect(() => {
    return () => {
      if (localPreview) {
        URL.revokeObjectURL(localPreview)
      }
    }
  }, [localPreview])

  const applyFile = (next: File) => {
    const error = validateRoomPhotoFile(next)

    if (error) {
      onInvalidFile(error)

      return
    }

    setFile(next)
    setLocalPreview(prev => {
      if (prev) {
        URL.revokeObjectURL(prev)
      }

      return URL.createObjectURL(next)
    })
    onFileChange(next)
  }

  const { getRootProps, getInputProps, open } = useDropzone({
    disabled,
    multiple: false,
    noClick: Boolean(previewUrl),
    noKeyboard: true,
    accept: {
      'image/jpeg': ['.jpg', '.jpeg'],
      'image/png': ['.png'],
      'image/webp': ['.webp']
    },
    onDrop: acceptedFiles => {
      const next = acceptedFiles[0]

      if (next) {
        applyFile(next)
      }
    }
  })

  const handleRemove = () => {
    setFile(null)
    setLocalPreview(prev => {
      if (prev) {
        URL.revokeObjectURL(prev)
      }

      return null
    })
    onFileChange(null)
    onRemove()
  }

  return (
    <div className='flex flex-col gap-3'>
      <Typography variant='body2' color='text.secondary'>
        {label}
      </Typography>
      <Dropzone>
        <div {...getRootProps({ className: 'dropzone' })}>
          <input {...getInputProps()} />
          {previewUrl ? (
            <img src={previewUrl} alt='Foto de la habitación' className='rounded-md object-cover is-full' style={{ maxHeight: 220 }} />
          ) : (
            <div className='flex items-center flex-col gap-2 text-center'>
              <CustomAvatar variant='rounded' skin='light' color='secondary'>
                <i className='ri-image-add-line' />
              </CustomAvatar>
              <Typography>{disabled ? 'Sin foto' : 'Arrastra una foto o elige un archivo'}</Typography>
              {!disabled ? (
                <>
                  <Typography variant='body2' color='text.disabled'>
                    JPG, PNG o WEBP. Máximo 5 MB.
                  </Typography>
                  <Button
                    variant='outlined'
                    size='small'
                    type='button'
                    onClick={event => {
                      event.preventDefault()
                      event.stopPropagation()
                      open()
                    }}
                  >
                    Elegir foto
                  </Button>
                </>
              ) : null}
            </div>
          )}
        </div>
      </Dropzone>
      {previewUrl && !disabled ? (
        <div className='flex flex-wrap gap-2'>
          <Button
            variant='outlined'
            size='small'
            type='button'
            onClick={event => {
              event.preventDefault()
              event.stopPropagation()
              open()
            }}
          >
            Cambiar foto
          </Button>
          <Button variant='outlined' color='error' size='small' type='button' onClick={handleRemove}>
            Quitar foto
          </Button>
        </div>
      ) : null}
      {file ? (
        <Typography variant='caption' color='text.secondary'>
          {file.name} · se subirá al guardar
        </Typography>
      ) : null}
    </div>
  )
}

export default RoomPhotoField
