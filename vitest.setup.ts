import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

/* Testing Library solo se limpia sola con `globals: true`; sin esto cada
   prueba vería lo que montaron las anteriores. */
afterEach(() => cleanup())
