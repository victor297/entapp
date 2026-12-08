import { createApi } from "@reduxjs/toolkit/query/react";
import { baseQueryWithReauth } from "./baseQueryWithReauth";
import { type ApiRecord } from "@/lib/operations";
import { fetchScopedRecords, fetchCustomerBookings, operationError } from "@/lib/scoped-records";

type Query = { resource: string; params?: Record<string, string | number | undefined> };
export interface WithdrawalBank { name: string; code: string }
export interface ResolvedBankAccount { accountName: string; accountNumber: string }
export const operationsApi = createApi({
  reducerPath: "operationsApi", tagTypes: ["Operations", "RefundPolicy"],
  baseQuery: baseQueryWithReauth,
  keepUnusedDataFor: 24 * 60 * 60,
  refetchOnMountOrArgChange: false,
  refetchOnFocus: false,
  refetchOnReconnect: false,
  endpoints: builder => ({
    providerInvoices: builder.query<ApiRecord[], string>({
      async queryFn(userId, _api, _extra, baseQuery) {
        try {
          const bookings = await fetchScopedRecords(baseQuery, "/booking", { serviceProvider: userId });
          const rows: ApiRecord[] = await fetchScopedRecords(baseQuery, "/invoice", { userId });
          for (const booking of bookings.filter(row => row.serviceProvider === userId)) rows.push(...await fetchScopedRecords(baseQuery, "/invoice", { bookingId: booking.id }));
          return { data: [...new Map(rows.map(row => [row.id, row])).values()] };
        } catch (error) { return { error: operationError(error) }; }
      }, providesTags: ["Operations"],
    }),
    operationList: builder.query<ApiRecord[], Query>({
      async queryFn({ resource, params }, _api, _extra, baseQuery) {
        try { return { data: await fetchScopedRecords(baseQuery, resource, params) }; }
        catch (error) { return { error: operationError(error) }; }
      }, providesTags: ["Operations"],
    }),
    operationRecord: builder.query<ApiRecord, string>({ query: url => url, providesTags: ["Operations"] }),
    withdrawalBanks: builder.query<WithdrawalBank[], void>({
      query: () => "/withdrawals/banks",
      keepUnusedDataFor: 60 * 60,
    }),
    resolveWithdrawalAccount: builder.mutation<ResolvedBankAccount, { accountNumber: string; bankCode: string }>({
      query: ({ accountNumber, bankCode }) => ({
        url: `/withdrawals/resolve-account?accountNumber=${encodeURIComponent(accountNumber)}&bankCode=${encodeURIComponent(bankCode)}`,
        method: "GET",
      }),
    }),
    refundPolicy: builder.query<ApiRecord, { resource: "catering" | "event-centers"; serviceId: string }>({
      query: ({ resource, serviceId }) => `/${resource}/${encodeURIComponent(serviceId)}/refund-policy`,
      providesTags: (_result, _error, arg) => [{ type: "RefundPolicy", id: `${arg.resource}:${arg.serviceId}` }],
    }),
    upsertRefundPolicy: builder.mutation<ApiRecord, {
      resource: "catering" | "event-centers";
      serviceId: string;
      body: unknown;
    }>({
      query: ({ resource, serviceId, body }) => ({
        url: `/${resource}/${encodeURIComponent(serviceId)}/refund-policy`,
        method: "POST",
        body,
        responseHandler: "content-type",
      }),
      invalidatesTags: (_result, _error, arg) => [{ type: "RefundPolicy", id: `${arg.resource}:${arg.serviceId}` }],
    }),
    operationMutation: builder.mutation<ApiRecord, { url: string; method: "POST" | "PATCH" | "DELETE"; body?: unknown }>({
      query: args => ({ ...args, responseHandler: "content-type" }), invalidatesTags: ["Operations"],
    }),
    customerBookings: builder.query<ApiRecord[], string>({
      async queryFn(userId, _api, _extra, baseQuery) {
        try { return { data: await fetchCustomerBookings(baseQuery, userId) }; }
        catch (error) { return { error: operationError(error) }; }
      }, providesTags: ["Operations"],
    }),
  }),
});
export const {
  useOperationListQuery,
  useOperationRecordQuery,
  useWithdrawalBanksQuery,
  useResolveWithdrawalAccountMutation,
  useOperationMutationMutation,
  useRefundPolicyQuery,
  useUpsertRefundPolicyMutation,
  useCustomerBookingsQuery,
  useProviderInvoicesQuery,
} = operationsApi;
