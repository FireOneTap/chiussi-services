# reCAPTCHA v3 Integration

## Setup

### 1. Get reCAPTCHA Keys from Google

1. Go to [Google reCAPTCHA Admin Console](https://www.google.com/recaptcha/admin)
2. Create a new site for reCAPTCHA v3
3. Get your:
   - **Site Key** (Public)
   - **Secret Key** (Private)

### 2. Configure Environment Variables

Add to `.env.local`:

```env
NEXT_PUBLIC_RECAPTCHA_SITE_KEY=your_site_key_here
RECAPTCHA_SECRET_KEY=your_secret_key_here
```

**Important:**
- `NEXT_PUBLIC_RECAPTCHA_SITE_KEY` - Public, visible to client (prefixed with `NEXT_PUBLIC_`)
- `RECAPTCHA_SECRET_KEY` - Private, server-only (NO `NEXT_PUBLIC_` prefix)

### 3. Integration in Components

#### Option A: With useRecaptcha Hook (Recommended)

```tsx
'use client'
import { useRecaptchaV3 } from '@/lib/useRecaptcha'

export default function TicketForm() {
  const { executeRecaptcha, isConfigured } = useRecaptchaV3()

  const handleSubmit = async (e) => {
    e.preventDefault()

    // Get reCAPTCHA score
    const result = await executeRecaptcha('submit_ticket')

    if (!result) {
      // reCAPTCHA verification failed
      console.error('reCAPTCHA failed')
      return
    }

    if (!result.isLegitimate) {
      // Score too low (likely bot)
      console.warn(`Suspicious activity detected (score: ${result.score})`)
      return
    }

    // Token is valid and score is good
    // Proceed with form submission
    console.log(`Legitimate submission (score: ${result.score})`)
  }

  if (!isConfigured) {
    console.warn('reCAPTCHA not configured')
  }

  return <form onSubmit={handleSubmit}>
    {/* form fields */}
  </form>
}
```

#### Option B: Direct API Call

```tsx
'use client'

export default function TicketForm() {
  const handleSubmit = async (e) => {
    e.preventDefault()

    // Get token from Google reCAPTCHA
    const token = await window.grecaptcha.execute(
      process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY,
      { action: 'submit_ticket' }
    )

    // Verify token on server
    const response = await fetch('/api/verify-recaptcha', {
      method: 'POST',
      body: JSON.stringify({ token })
    })

    const { isLegitimate, score } = await response.json()

    if (isLegitimate) {
      // Safe to proceed
      console.log(`Score: ${score}`)
    } else {
      // Likely bot
      console.warn('Suspicious activity')
    }
  }
}
```

## API Endpoint

### POST /api/verify-recaptcha

Verify reCAPTCHA v3 token from client.

**Request:**
```json
{
  "token": "recaptcha_token_from_google"
}
```

**Response (Success):**
```json
{
  "success": true,
  "score": 0.85,
  "isLegitimate": true,
  "action": "submit_ticket",
  "challengeTimestamp": "2024-01-31T12:00:00Z",
  "hostname": "chiussi-services.com"
}
```

**Response (Failure):**
```json
{
  "success": false,
  "score": 0,
  "error": "reCAPTCHA verification failed"
}
```

## Score Interpretation

- **0.9 - 1.0**: Almost certainly legitimate
- **0.7 - 0.9**: Probably legitimate
- **0.5 - 0.7**: Unclear (depending on context)
- **0.3 - 0.5**: Probably bot
- **0.0 - 0.3**: Almost certainly bot

### Recommended Thresholds

- **Ticket form**: 0.5 (moderate bot protection)
- **Login form**: 0.7 (strict bot protection)
- **Comment form**: 0.4 (lenient bot protection)

Current setting: **0.5**

## How reCAPTCHA v3 Works

1. **Client Side:**
   - User interacts with page (no visible challenge)
   - `executeRecaptcha()` sends request to Google
   - Google returns token + invisible score

2. **Server Side:**
   - POST token to `/api/verify-recaptcha`
   - Route sends token to Google for verification
   - Google returns score (0.0 to 1.0)
   - Route returns whether score exceeds threshold

3. **Decision:**
   - Score >= 0.5: Allow submission
   - Score < 0.5: Block/challenge user

## Implementation in Ticket Form

```tsx
import { useRecaptchaV3 } from '@/lib/useRecaptcha'

export default function TicketForm() {
  const { executeRecaptcha } = useRecaptchaV3()
  const [error, setError] = useState(null)

  const handleSubmit = async (e) => {
    e.preventDefault()

    // Verify reCAPTCHA
    const result = await executeRecaptcha('submit_ticket')

    if (!result?.isLegitimate) {
      setError('Suspicious activity detected. Please try again.')
      return
    }

    // Continue with form submission
    await submitTicket(formData)
  }

  return (
    <form onSubmit={handleSubmit}>
      {/* form fields */}
      {error && <p className="text-red-500">{error}</p>}
      <button type="submit">Submit</button>
    </form>
  )
}
```

## Testing

### Test with Bot Score (for development)

Use Google's test keys to simulate different scores:

```env
NEXT_PUBLIC_RECAPTCHA_SITE_KEY=6LeIxAcTAAAAAJcZVRqyHh71UMIEGNQ_MXjiZKhI
RECAPTCHA_SECRET_KEY=6LeIxAcTAAAAAGG-vFI1TnRWxMZNFuojJ4WifJWe
```

⚠️ **These test keys always return score 0.9 (always pass)**

### Debugging

Check browser console for:
- `grecaptcha` object loaded
- Token generation errors
- API verification responses

Check server logs for:
- reCAPTCHA API responses
- Score calculations
- Error codes from Google

## Security Considerations

1. **Never expose secret key** - Only use on server (done via `/api/verify-recaptcha`)
2. **Validate on server** - Don't trust client-side score alone
3. **Use HTTPS** - Required for reCAPTCHA
4. **Monitor abuse** - Track low scores and patterns
5. **Combine with other checks** - Don't rely on reCAPTCHA alone

## Common Issues

### "reCAPTCHA not configured"
- Check `.env.local` has `NEXT_PUBLIC_RECAPTCHA_SITE_KEY`
- Restart dev server after adding env var

### Script fails to load
- Check internet connection
- Verify site key is correct
- Check browser console for errors

### Always returns score 0
- Likely using development/test keys
- Verify you're using production keys

### Score too low for legitimate users
- Adjust `MIN_SCORE` threshold in `/api/verify-recaptcha/route.ts`
- Current: 0.5
- Try 0.4 or 0.3 for more lenient validation

## Future Improvements

1. **Rate limiting** - Combine with rate limit checks
2. **IP reputation** - Check user IP quality
3. **Custom scoring** - Adjust score based on form fields
4. **Analytics** - Track abuse patterns
5. **Manual review** - Flag suspicious submissions for review
