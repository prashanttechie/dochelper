import { Resend } from 'resend'

const resend = new Resend(process.env.RESEND_API_KEY)

export async function sendFileByEmail(
  to: string,
  filename: string,
  mimeType: string,
  buffer: Buffer
): Promise<void> {
  const from = process.env.EMAIL_FROM || 'onboarding@resend.dev'

  const { error } = await resend.emails.send({
    from,
    to,
    subject: `Your converted file: ${filename}`,
    html: `<p>Your file <strong>${filename}</strong> is attached.</p><p style="color:#888;font-size:12px">Sent via DocHelper</p>`,
    attachments: [
      {
        filename,
        content: buffer.toString('base64'),
        contentType: mimeType,
      },
    ],
  })

  if (error) {
    throw new Error(error.message)
  }
}
