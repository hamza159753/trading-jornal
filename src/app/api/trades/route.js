import { requireAuthenticatedUser } from '@/lib/authServer'
import { createTrade, getProfile, listTrades, validateTradePayload } from '@/lib/tradeRepository'

export async function GET(request) {
  const auth = await requireAuthenticatedUser()
  if (auth.error) return auth.error

  try {
    const { searchParams } = new URL(request.url)
    const filters = {
      search: searchParams.get('search') ?? '',
      type: searchParams.get('type') ?? '',
      status: searchParams.get('status') ?? '',
      result: searchParams.get('result') ?? '',
      satisfactionEmoji: searchParams.get('satisfactionEmoji') ?? '',
      setupTag: searchParams.get('setupTag') ?? '',
      marker: searchParams.get('marker') ?? '',
      date: searchParams.get('date') ?? '',
      dateFrom: searchParams.get('dateFrom') ?? '',
      dateTo: searchParams.get('dateTo') ?? '',
      sortBy: searchParams.get('sortBy') ?? 'date-desc',
    }

    const trades = await listTrades(auth.supabase, auth.user.id, filters)
    return Response.json({ trades })
  } catch (error) {
    console.error('[GET /api/trades]', error)
    return Response.json({ error: 'Failed to fetch trades.' }, { status: 500 })
  }
}

export async function POST(request) {
  const auth = await requireAuthenticatedUser()
  if (auth.error) return auth.error

  try {
    const payload = await request.json()
    const validationError = validateTradePayload(payload)

    if (validationError) {
      return Response.json({ error: validationError }, { status: 400 })
    }

    const profile = await getProfile(auth.supabase, auth.user.id, auth.user)
    const trade = await createTrade(auth.supabase, auth.user.id, payload, {
      usdToEurRate: profile?.usdToEurRate,
    })
    return Response.json({ trade }, { status: 201 })
  } catch (error) {
    console.error('[POST /api/trades]', error)
    return Response.json({ error: 'Failed to save trade.' }, { status: 500 })
  }
}
