'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'

import Breadcrumbs from '@mui/material/Breadcrumbs'
import Typography from '@mui/material/Typography'

import type { Locale } from '@configs/i18n'
import { getLocalizedUrl } from '@/utils/i18n'

export type AppCrumb = {
  label: string
  href?: string
  onClick?: () => void
}

const AppBreadcrumbs = ({ items, title }: { items: AppCrumb[]; title: string }) => {
  const { lang: locale } = useParams()

  return (
    <Breadcrumbs
      className='mbe-3'
      aria-label='Ruta'
      sx={{
        '&& .MuiBreadcrumbs-li > a, && .MuiBreadcrumbs-li > button': {
          color: 'var(--mui-palette-primary-main)',
          fontWeight: 400,
          '&:hover': {
            color: 'var(--mui-palette-primary-main)'
          }
        }
      }}
    >
      {items.map((item, index) => {
        const key = `${item.label}-${index}`

        if (item.href) {
          return (
            <Typography
              key={key}
              component={Link}
              href={getLocalizedUrl(item.href, locale as Locale)}
              color='primary'
              className='no-underline'
            >
              {item.label}
            </Typography>
          )
        }

        if (item.onClick) {
          return (
            <Typography
              key={key}
              component='button'
              type='button'
              onClick={item.onClick}
              color='primary'
              className='cursor-pointer border-0 bg-transparent p-0'
            >
              {item.label}
            </Typography>
          )
        }

        return (
          <Typography key={key} color='primary'>
            {item.label}
          </Typography>
        )
      })}
      <Typography component='h1' variant='body1' color='text.primary' sx={{ fontWeight: 600 }}>
        {title}
      </Typography>
    </Breadcrumbs>
  )
}

export default AppBreadcrumbs
