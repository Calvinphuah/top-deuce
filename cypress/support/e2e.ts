import type { BigTwoTestApi } from '../../client/src/testHook'

declare global {
  interface Window {
    __bigTwo?: BigTwoTestApi
  }
}

export {}
