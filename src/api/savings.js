import { getToken } from "../utils/secureStorage";
import instance from "../redux/instance";

// GO Customer Savings API ("My Savings" screen). The backend decides whether
// the data is sample or real (go_customer_savings.data_mode); the response's
// is_sample_data flag tells the UI which one it got.

export const SAVINGS_PAGE_SIZE = 20;

// Period keys as the API defines them.
export const SAVINGS_PERIODS = ["30d", "3m", "1y", "all"];

const post = async (path, params) => {
  const token = await getToken();
  const res = await instance.post(path, {
    jsonrpc: "2.0",
    method: "call",
    params: { token, ...params },
  });

  const result = res?.data?.result;
  const error = res?.data?.error?.data?.message || res?.data?.error?.message || result?.error;
  if (!result || error || result.success === false) {
    throw new Error(error || result?.message || `Savings API ${path} failed`);
  }
  return result;
};

// Summary, category breakdown, top merchants and the first page of
// transactions in one call.
export const getSavingsDashboard = ({ period = "all", limit = SAVINGS_PAGE_SIZE, offset = 0 } = {}) =>
  post("v1/customer/savings/dashboard", { period, limit, offset });

// Further pages of transactions (optionally filtered by category_name).
export const getSavingsTransactions = ({
  period = "all",
  category,
  limit = SAVINGS_PAGE_SIZE,
  offset = 0,
} = {}) =>
  post("v1/customer/savings/transactions", {
    period,
    ...(category ? { category } : {}),
    limit,
    offset,
  });

// Single transaction, by id or reference.
export const getSavingsTransactionDetail = ({ transactionId, reference } = {}) =>
  post("v1/customer/savings/transaction/detail", {
    ...(transactionId != null ? { transaction_id: transactionId } : {}),
    ...(reference ? { reference } : {}),
  });
