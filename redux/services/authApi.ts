import { createApi } from "@reduxjs/toolkit/query/react";
import { baseQueryWithReauth } from "./baseQueryWithReauth";
import { persistBookmarkState } from "../../lib/bookmark-state";
import { persistCurrentUser } from "../../lib/current-user";

export enum UserType {
  ADMIN = "ADMIN",
  SERVICE_PROVIDER = "SERVICE_PROVIDER",
  CUSTOMER = "CUSTOMER",
  STAFF = "STAFF",
}

export enum ServiceType {
  EVENTCENTERS = "EVENTCENTERS",
  CATERING = "CATERING",
  ALL = "ALL",
}

export interface CreateCustomerRequest {
  firstName: string;
  lastName: string;
  email: string;
  userType: UserType.CUSTOMER;
  password: string;
}

export interface CreateServiceProviderRequest {
  firstName: string;
  lastName: string;
  email: string;
  userType: UserType.SERVICE_PROVIDER;
  password: string;
  businessName: string;
  // serviceType: ServiceType;
}

export type CreateUserRequest =
  | CreateCustomerRequest
  | CreateServiceProviderRequest;

export interface ServiceProvider {
  id: string;
  businessName: string;
  serviceType: ServiceType;
  businessLogo: string | null;
  pricingInfo: string | null;
  regulations: string | null;
  additionalInformation: string | null;
  workingHours: string | null;
  createdAt: string;
  updatedAt: string;
}
export interface UserResponse {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  isEmailVerified: boolean;
  password: string;
  userType: UserType;
  serviceType?: ServiceType;
  status: string;
  refreshToken: string | null;
  lastLoginAt: string | null;
  loginAttempts: number;
  streetAddress: string | null;
  streetAddress2: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  location: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  deletedBy: string | null;
  serviceProvider: ServiceProvider | null;
  catering?: string[];
  eventCenter?: string[];
}

export interface VerifyUserRequest {
  id: string;
  token: string;
}

export interface VerifyUserResponse {
  id: string;
  isEmailVerified: boolean;
}

export interface ResendVerificationRequest {
  id: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  user: UserResponse;
  access_token: string;
  refresh_token?: string;
}
export interface ForgotPasswordRequest {
  email: string;
}

export interface ChangePasswordRequest {
  id: string;
  token: string;
  password: string;
}
export interface RefreshTokenResponse {
  access_token: string;
}

export interface UpdateUserRequest {
  status?: string;
  firstName?: string;
  lastName?: string;
  country?: string;
  state?: string;
  location?: string;
}

export interface UpdateMyProfileRequest {
  firstName?: string;
  lastName?: string;
  streetAddress?: string;
  streetAddress2?: string;
  city?: string;
  state?: string;
  country?: string;
}

export interface ChangeMyPasswordRequest {
  oldPassword: string;
  password: string;
}
export const api = createApi({
  reducerPath: "api",
  tagTypes: ["User", "Bookmarks", "Profile"],
  baseQuery: baseQueryWithReauth,
  keepUnusedDataFor: 24 * 60 * 60,
  refetchOnMountOrArgChange: false,
  refetchOnFocus: false,
  refetchOnReconnect: false,
  endpoints: (builder) => ({
    createUser: builder.mutation<UserResponse, CreateUserRequest>({
      query: (body) => ({
        url: "/users/create",
        method: "POST",
        body,
        // Signup can be delayed while the database connection wakes up. Let
        // the server finish and return its real result instead of aborting at
        // the shared API client's 20 second timeout.
        timeout: 0,
      }),
    }),
    verifyUser: builder.mutation<VerifyUserResponse, VerifyUserRequest>({
      query: (body) => ({
        url: "/users/verify",
        method: "POST",
        body,
      }),
    }),
    resendVerification: builder.mutation<
      UserResponse,
      ResendVerificationRequest
    >({
      query: (body) => ({
        url: "/users/resend-verification",
        method: "POST",
        body,
      }),
    }),
    login: builder.mutation<LoginResponse, LoginRequest>({
      query: (body) => ({
        url: "/users/login",
        method: "POST",
        body,
      }),
      transformResponse: (response: LoginResponse) => {
        persistBookmarkState(response.user);
        persistCurrentUser(response.user);
        return response;
      },
      invalidatesTags: (result, error) => result && !error ? [{ type: "Bookmarks", id: result.user.id }, "Profile"] : [],
    }),
    forgotPassword: builder.mutation<string, ForgotPasswordRequest>({
      query: (body) => ({
        url: "/users/forgot-password",
        method: "POST",
        body,
        responseHandler: "content-type",
      }),
    }),
    changePassword: builder.mutation<UserResponse, ChangePasswordRequest>({
      query: (body) => ({
        url: "/users/change-password",
        method: "POST",
        body,
      }),
    }),
    refreshToken: builder.mutation<RefreshTokenResponse, void>({
      query: () => ({
        url: "/users/refresh-login",
        method: "POST",
      }),
    }),
    getUserById: builder.query<UserResponse, string>({
      query: (id) => ({
        url: `/users/${id}`,
        method: "GET",
      }),
      providesTags: (_result, _error, id) => [{ type: "User", id }],
    }),
    updateUser: builder.mutation<
      UserResponse,
      { id: string; body: UpdateUserRequest }
    >({
      query: ({ id, body }) => ({
        url: `/users/${id}`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: (_result, error, { id }) => error ? [] : [{ type: "User", id }],
    }),
    getMe: builder.query<UserResponse, void>({
      query: () => "/users/me",
      transformResponse: (response: UserResponse) => {
        persistCurrentUser(response);
        return response;
      },
      providesTags: ["Profile"],
    }),
    updateMyProfile: builder.mutation<UserResponse, UpdateMyProfileRequest>({
      query: (body) => ({ url: "/users/me", method: "PATCH", body }),
      transformResponse: (response: UserResponse) => {
        persistCurrentUser(response);
        return response;
      },
      invalidatesTags: (_result, error) => error ? [] : ["Profile"],
    }),
    changeMyPassword: builder.mutation<{ message: string }, ChangeMyPasswordRequest>({
      query: (body) => ({ url: "/users/me/change-password", method: "POST", body }),
    }),
    deleteMyAccount: builder.mutation<{ message: string }, void>({
      query: () => ({ url: "/users/me", method: "DELETE" }),
      invalidatesTags: ["Profile", "User"],
    }),
  }),
});

export const {
  useCreateUserMutation,
  useVerifyUserMutation,
  useResendVerificationMutation,
  useLoginMutation,
  useForgotPasswordMutation,
  useChangePasswordMutation,
  useRefreshTokenMutation,
  useGetUserByIdQuery,
  useUpdateUserMutation,
  useGetMeQuery,
  useUpdateMyProfileMutation,
  useChangeMyPasswordMutation,
  useDeleteMyAccountMutation,
} = api;
