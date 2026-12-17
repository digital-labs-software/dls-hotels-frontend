'use client'

import type { ReactNode } from 'react'

import Dialog from '@mui/material/Dialog'
import IconButton from '@mui/material/IconButton'

type Props = {
  open: boolean
  imageUrl?: string | null
  alt: string
  onClose: () => void
  fallback?: ReactNode
}

const PhotoPreviewDialog = ({ open, imageUrl, alt, onClose, fallback }: Props) => (
  <Dialog open={open} onClose={onClose} maxWidth='md' fullWidth>
    <div className='relative'>
      <IconButton
        aria-label='Cerrar'
        onClick={onClose}
        className='absolute'
        sx={{
          top: 8,
          right: 8,
          zIndex: 1,
          color: '#fff',
          backgroundColor: 'rgba(0,0,0,0.55)',
          '&:hover': { backgroundColor: 'rgba(0,0,0,0.75)' }
        }}
      >
        <i className='ri-close-line' />
      </IconButton>
      {imageUrl ? <img src={imageUrl} alt={alt} className='is-full' /> : fallback}
    </div>
  </Dialog>
)

export default PhotoPreviewDialog
