import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, expect, it, vi } from 'vitest'
import PatientsPage from '@/pages/doctor/PatientsPage.vue'
import { signupWithPassword } from '@/lib/backend-auth'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

it('creates a reusable code by default, supports one-time codes, and can revoke reusable codes', async () => {
  const codes = [{ id: 'shared', code: 'SharedExisting', is_permanent: true, created_at: '2026-01-01' }]
  const fetchMock = vi.fn(async (url: string, options: RequestInit) => {
    const isCodeRequest = new URL(url).pathname.endsWith('/doctor_verification_codes')
    return Response.json({ data: isCodeRequest && options.method === 'GET' ? codes : [] })
  })
  vi.stubGlobal('fetch', fetchMock)
  vi.spyOn(window, 'confirm').mockReturnValue(true)

  const wrapper = mount(PatientsPage)
  try {
    await wrapper.get('[data-testid="open-code-manager"]').trigger('click')
    await flushPromises()
    const input = wrapper.get('[data-testid="verification-code-input"]')
    const create = wrapper.get('[data-testid="create-verification-code"]')

    await input.setValue('SharedNew')
    await create.trigger('click')
    await flushPromises()

    await wrapper.get('#verification-code-usage').setValue('false')
    await input.setValue('SingleUse')
    await create.trigger('click')
    await flushPromises()

    await wrapper.get('[aria-label="撤销验证码"]').trigger('click')
    await flushPromises()

    const payloads = (method: string) => fetchMock.mock.calls
      .filter(([url, options]) => url.includes('/doctor_verification_codes') && options.method === method)
      .map(([, options]) => JSON.parse(String(options.body)))
    expect(payloads('POST').map(({ data }) => data)).toEqual([
      { code: 'SharedNew', is_permanent: true, is_used: false },
      { code: 'SingleUse', is_permanent: false, is_used: false },
    ])
    expect(payloads('DELETE')).toEqual([{ filters: [{ op: 'eq', field: 'id', value: 'shared' }] }])
  } finally {
    wrapper.unmount()
  }
})

it('distinguishes a closed signup endpoint from a rejected code', async () => {
  const request = { username: 'doctor-test', password: 'test-only', role: 'doctor' as const, verificationCode: 'SharedNew' }
  vi.stubGlobal('fetch', vi.fn()
    .mockResolvedValueOnce(new Response('<html>Forbidden</html>', { status: 403 }))
    .mockResolvedValueOnce(Response.json({ error: '验证码已被使用' }, { status: 400 })))

  await expect(signupWithPassword(request)).rejects.toThrow('当前站点未开放注册')
  await expect(signupWithPassword(request)).rejects.toThrow('验证码已被使用')
})
