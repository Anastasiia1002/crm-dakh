import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getInquiry, listInquiries, updateInquiryStatus } from '@/api/inquiries'
import type { InquiryStatus } from '@/lib/inquiries'

export function useInquiries(query: { page: number; limit: number; status?: InquiryStatus }) {
  return useQuery({
    queryKey: ['inquiries', query],
    queryFn: ({ signal }) => listInquiries(query, signal),
  })
}

export function useInquiry(id: string) {
  return useQuery({
    queryKey: ['inquiry', id],
    queryFn: ({ signal }) => getInquiry(id, signal),
    enabled: id.length > 0,
  })
}

export function useUpdateInquiryStatus(id: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (status: InquiryStatus) => updateInquiryStatus(id, status),
    onSuccess: async (inquiry) => {
      client.setQueryData(['inquiry', id], inquiry)
      await client.invalidateQueries({ queryKey: ['inquiries'] })
    },
  })
}
