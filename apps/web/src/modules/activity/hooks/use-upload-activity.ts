import { zodResolver } from '@hookform/resolvers/zod'
import { useRef, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'

type Status = 'idle' | 'uploading' | 'error' | 'success'

type Options = { upload?: (form: FormData) => Promise<Response>; onSuccess?: () => void }

const MAX_BYTES = 10 * 1024 * 1024
const EXTENSIONS = new Set(['fit', 'tcx', 'gpx'])
const errorBody = z.object({ error: z.string() })
const GENERIC_ERROR = 'Something went wrong. Try again.'

const extensionOf = (name: string) => name.split('.').pop()?.toLowerCase() ?? ''

const uploadSchema = z.object({
    file: z
        .instanceof(File, { message: 'Choose a file' })
        .refine((file) => EXTENSIONS.has(extensionOf(file.name)), 'Use a FIT, TCX or GPX file')
        .refine((file) => file.size <= MAX_BYTES, 'The file is larger than 10 MB'),
})

type FormValues = z.infer<typeof uploadSchema>

const defaultUpload = (body: FormData) => fetch('/api/activities/upload', { method: 'POST', body })

export function useUploadActivity({ upload = defaultUpload, onSuccess }: Options = {}) {
    const [status, setStatus] = useState<Status>('idle')
    const form = useForm<FormValues>({
        resolver: zodResolver(uploadSchema),
        mode: 'onChange',
        defaultValues: { file: undefined },
    })

    const uploadingRef = useRef(false)
    const [inputKey, setInputKey] = useState(0)

    const file = useWatch({ control: form.control, name: 'file' })

    const selectFile = (next: File | undefined) => {
        setStatus('idle')
        if (!next) {
            form.reset()
            return
        }
        form.setValue('file', next, { shouldValidate: true })
    }

    const reset = () => {
        form.reset()
        setStatus('idle')
        setInputKey((key) => key + 1)
    }

    const run = async (values: FormValues) => {
        if (uploadingRef.current) return
        uploadingRef.current = true
        setStatus('uploading')
        const body = new FormData()
        body.append('file', values.file)
        try {
            const response = await upload(body)
            if (response.ok) {
                setStatus('success')
                reset()
                onSuccess?.()
                return
            }
            const data: unknown = await response.json().catch(() => null)
            const parsed = errorBody.safeParse(data)
            const message = parsed.success ? parsed.data.error : GENERIC_ERROR
            toast.error(message)
            setStatus('error')
        } catch {
            toast.error(GENERIC_ERROR)
            setStatus('error')
        } finally {
            uploadingRef.current = false
        }
    }

    const submit = (event?: React.BaseSyntheticEvent) => form.handleSubmit(run)(event)

    return {
        form,
        file,
        submit,
        selectFile,
        reset,
        inputKey,
        status,
    }
}
