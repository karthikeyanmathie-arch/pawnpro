import { API_BASE_URL } from "./config";
import { Pledge, Customer, PledgeItem, JewellDesign } from "./types";

const handleUnauthorized = () => {
  // Clear token and reload the page.
  // The App component will detect the missing token and show the login page.
  localStorage.removeItem("accessToken");
  window.location.reload();
};

const apiClient = async (
  endpoint: string,
  options: RequestInit = {}
): Promise<Response> => {
  const token = localStorage.getItem("accessToken");
  const headers = new Headers(options.headers || {});

  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  if (!headers.has("accept")) {
    headers.set("accept", "application/json");
  }

  // For FormData, the browser sets the Content-Type header with the correct boundary.
  // Manually setting it will cause issues.
  if (
    !(options.body instanceof FormData) &&
    options.body &&
    !headers.has("Content-Type")
  ) {
    headers.set("Content-Type", "application/json");
  }

  try {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers,
    });

    if (response.status === 401) {
      handleUnauthorized();
      // We throw an error to prevent the calling code from processing a bad response.
      // The page is about to reload anyway.
      throw new Error("Unauthorized");
    }

    return response;
  } catch (error) {
    // Handle network errors or the thrown 'Unauthorized' error.
    console.error("API Client Error:", error);

    // For 'Unauthorized', we need to return a promise that never resolves
    // to prevent the original caller from continuing execution before the reload happens.
    if ((error as Error).message === "Unauthorized") {
      return new Promise(() => {});
    }

    // Re-throw other errors so the calling function's catch block can handle them.
    throw error;
  }
};

// API Functions
export const getPledges = async (
  skip: number = 0,
  limit: number = 100
): Promise<Pledge[]> => {
  const response = await apiClient(`/pledges/?skip=${skip}&limit=${limit}`, {
    method: "GET",
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch pledges: ${response.statusText}`);
  }

  return await response.json();
};

export const getCustomer = async (customerId: number): Promise<Customer> => {
  const response = await apiClient(`/customers/${customerId}`, {
    method: "GET",
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch customer: ${response.statusText}`);
  }

  return await response.json();
};

export const getPledgeItems = async (
  pledgeId: number
): Promise<PledgeItem[]> => {
  const response = await apiClient(`/pledges/${pledgeId}/items`, {
    method: "GET",
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch pledge items: ${response.statusText}`);
  }

  return await response.json();
};

export const getJewellDesign = async (
  designId: number
): Promise<JewellDesign> => {
  const response = await apiClient(`/jewell_designs/${designId}`, {
    method: "GET",
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch jewellery design: ${response.statusText}`);
  }

  return await response.json();
};

export const updatePledge = async (
  pledgeId: number,
  pledgeData: {
    customer_id: number;
    scheme_id: number;
    pledge_date: string;
    due_date: string;
    item_count: number;
    gross_weight: number;
    net_weight: number;
    document_charges: number;
    first_month_interest: number;
    total_loan_amount: number;
    final_amount: number;
    status: "active" | "inactive";
    is_move_to_bank: boolean;
    remarks?: string;
    company_id: number;
  }
): Promise<Pledge> => {
  console.log("Sending pledge update data:", {
    pledgeId,
    gross_weight: pledgeData.gross_weight,
    net_weight: pledgeData.net_weight,
    full_data: pledgeData,
  });

  const response = await apiClient(`/pledges/${pledgeId}`, {
    method: "PUT",
    body: JSON.stringify(pledgeData),
  });

  if (!response.ok) {
    let errorDetails;
    try {
      errorDetails = await response.json();
    } catch (e) {
      errorDetails = await response.text();
    }
    console.error("Update pledge error:", response.status, errorDetails);
    throw new Error(
      `Failed to update pledge: ${response.statusText} - ${JSON.stringify(
        errorDetails
      )}`
    );
  }

  const result = await response.json();
  console.log("Pledge update successful:", result);
  return result;
};

export const updateCustomer = async (
  customerId: number,
  customerData: Partial<Customer>
): Promise<Customer> => {
  const response = await apiClient(`/customers/${customerId}`, {
    method: "PUT",
    body: JSON.stringify(customerData),
  });

  if (!response.ok) {
    throw new Error(`Failed to update customer: ${response.statusText}`);
  }

  return await response.json();
};

export const updatePledgeItem = async (
  pledgeItemId: number,
  itemData: Partial<PledgeItem>
): Promise<PledgeItem> => {
  const response = await apiClient(`/pledge-items/${pledgeItemId}`, {
    method: "PUT",
    body: JSON.stringify(itemData),
  });

  if (!response.ok) {
    throw new Error(`Failed to update pledge item: ${response.statusText}`);
  }

  return await response.json();
};

export const createPledgeItem = async (itemData: {
  pledge_id: number;
  jewell_design_id: number;
  jewell_condition: string;
  gross_weight: number;
  net_weight: number;
  image: string;
  net_value: number;
  remarks: string;
}): Promise<PledgeItem> => {
  console.log("Sending pledge item data:", itemData);

  // Validate required fields
  if (!itemData.pledge_id || itemData.pledge_id <= 0) {
    throw new Error("Invalid pledge_id for pledge item creation");
  }
  if (!itemData.jewell_design_id || itemData.jewell_design_id <= 0) {
    throw new Error("Invalid jewell_design_id for pledge item creation");
  }
  if (!itemData.jewell_condition || itemData.jewell_condition.trim() === "") {
    throw new Error("Invalid jewell_condition for pledge item creation");
  }

  const response = await apiClient(`/pledge-items/`, {
    method: "POST",
    body: JSON.stringify(itemData),
  });

  if (!response.ok) {
    let errorDetails;
    try {
      errorDetails = await response.json();
    } catch (e) {
      errorDetails = await response.text();
    }
    console.error("Create pledge item error:", response.status, errorDetails);
    throw new Error(
      `Failed to create pledge item: ${response.statusText} - ${JSON.stringify(
        errorDetails
      )}`
    );
  }

  return await response.json();
};

export const deletePledgeItem = async (pledgeItemId: number): Promise<void> => {
  const response = await apiClient(`/pledge-items/${pledgeItemId}`, {
    method: "DELETE",
  });

  if (!response.ok) {
    throw new Error(`Failed to delete pledge item: ${response.statusText}`);
  }
};

export const deleteAllPledgeItems = async (
  pledgeId: number
): Promise<string> => {
  const response = await apiClient(`/pledges/${pledgeId}/items`, {
    method: "DELETE",
  });

  if (!response.ok) {
    throw new Error(
      `Failed to delete all pledge items: ${response.statusText}`
    );
  }

  return await response.json();
};

export const getAllJewellDesigns = async (): Promise<JewellDesign[]> => {
  const response = await apiClient("/jewell_designs/", {
    method: "GET",
  });

  if (!response.ok) {
    throw new Error(
      `Failed to fetch jewellery designs: ${response.statusText}`
    );
  }

  return await response.json();
};

export const createPledge = async (pledgeData: {
  customer_id: number;
  scheme_id: number;
  pledge_date: string;
  due_date: string;
  item_count: number;
  gross_weight: number;
  net_weight: number;
  document_charges: number;
  first_month_interest: number;
  total_loan_amount: number;
  final_amount: number;
  status: "active" | "inactive";
  is_move_to_bank: boolean;
  remarks: string;
  company_id: number;
}): Promise<Pledge> => {
  console.log("Creating pledge with data:", pledgeData);
  const response = await apiClient("/pledges/", {
    method: "POST",
    body: JSON.stringify(pledgeData),
  });

  if (!response.ok) {
    let errorDetails;
    try {
      errorDetails = await response.json();
    } catch (e) {
      errorDetails = await response.text();
    }
    console.error("Create pledge error:", response.status, errorDetails);
    throw new Error(
      `Failed to create pledge: ${response.statusText} - ${JSON.stringify(
        errorDetails
      )}`
    );
  }

  return await response.json();
};

// New unified API functions for pledge with items
export const createPledgeWithItems = async (pledgeData: {
  customer_id: number;
  scheme_id: number;
  pledge_date: string;
  due_date: string;
  document_charges: number;
  first_month_interest: number;
  total_loan_amount: number;
  final_amount: number;
  status: "active" | "inactive";
  is_move_to_bank: boolean;
  remarks?: string;
  items: Array<{
    jewell_design_id: number;
    jewell_condition: string;
    gross_weight: number;
    net_weight: number;
    net_value: number;
    remarks?: string;
  }>;
  auto_calculate_weights?: boolean;
  auto_calculate_item_count?: boolean;
}): Promise<{
  pledge: Pledge;
  items: PledgeItem[];
  warnings?: string[];
}> => {
  console.log("Creating pledge with items:", pledgeData);

  const response = await apiClient("/pledges/with-items", {
    method: "POST",
    body: JSON.stringify(pledgeData),
  });

  if (!response.ok) {
    let errorDetails;
    try {
      errorDetails = await response.json();
    } catch (e) {
      errorDetails = await response.text();
    }
    console.error(
      "Create pledge with items error:",
      response.status,
      errorDetails
    );

    if (response.status === 422) {
      throw new Error(
        JSON.stringify({
          type: "validation",
          status: 422,
          details: errorDetails,
        })
      );
    }

    throw new Error(
      `Failed to create pledge with items: ${
        response.statusText
      } - ${JSON.stringify(errorDetails)}`
    );
  }

  const result = await response.json();
  console.log("Pledge with items created successfully:", result);
  return result;
};

export const updatePledgeWithItems = async (
  pledgeId: number,
  pledgeData: {
    customer_id: number;
    scheme_id: number;
    pledge_date: string;
    due_date: string;
    document_charges: number;
    first_month_interest: number;
    total_loan_amount: number;
    final_amount: number;
    status: "active" | "inactive";
    is_move_to_bank: boolean;
    remarks?: string;
    items: Array<{
      pledge_item_id?: number;
      jewell_design_id: number;
      jewell_condition: string;
      gross_weight: number;
      net_weight: number;
      net_value: number;
      remarks?: string;
      action: "add" | "update" | "keep";
    }>;
    delete_item_ids?: number[];
    auto_calculate_weights?: boolean;
    auto_calculate_item_count?: boolean;
  }
): Promise<{
  pledge: Pledge;
  items: PledgeItem[];
  warnings?: string[];
}> => {
  console.log("Updating pledge with items:", { pledgeId, data: pledgeData });

  const response = await apiClient(`/pledges/${pledgeId}/with-items`, {
    method: "PUT",
    body: JSON.stringify(pledgeData),
  });

  if (!response.ok) {
    let errorDetails;
    try {
      errorDetails = await response.json();
    } catch (e) {
      errorDetails = await response.text();
    }
    console.error(
      "Update pledge with items error:",
      response.status,
      errorDetails
    );

    if (response.status === 422) {
      throw new Error(
        JSON.stringify({
          type: "validation",
          status: 422,
          details: errorDetails,
        })
      );
    }

    throw new Error(
      `Failed to update pledge with items: ${
        response.statusText
      } - ${JSON.stringify(errorDetails)}`
    );
  }

  const result = await response.json();
  console.log("Pledge with items updated successfully:", result);
  return result;
};

// ===== BANK MANAGEMENT API FUNCTIONS =====

// Fetch all banks with optional query parameters
export const fetchBanks = async (params?: {
  skip?: number;
  limit?: number;
  status?: string;
  search?: string;
}) => {
  try {
    const queryParams = new URLSearchParams();
    if (params?.skip) queryParams.append("skip", params.skip.toString());
    if (params?.limit) queryParams.append("limit", params.limit.toString());
    if (params?.status) queryParams.append("status", params.status);
    if (params?.search) queryParams.append("search", params.search);

    const queryString = queryParams.toString();
    const endpoint = `/banks/${queryString ? `?${queryString}` : ""}`;

    const response = await apiClient(endpoint, {
      method: "GET",
    });

    if (!response.ok) {
      const errorDetails = await response.json().catch(() => ({}));
      console.error("Fetch banks error:", response.status, errorDetails);
      throw new Error(`Failed to fetch banks: ${response.statusText}`);
    }

    const result = await response.json();
    console.log("Banks fetched successfully:", result);
    return result;
  } catch (error) {
    console.error("Fetch banks error:", error);
    throw error;
  }
};

// Create new bank
export const createBank = async (bankData: {
  bank_name: string;
  branch_name: string;
  account_name: string;
  status: string;
}) => {
  try {
    const response = await apiClient("/banks/", {
      method: "POST",
      body: JSON.stringify(bankData),
    });

    if (!response.ok) {
      const errorDetails = await response.json().catch(() => ({}));
      console.error("Create bank error:", response.status, errorDetails);

      if (response.status === 422) {
        throw new Error(
          JSON.stringify({
            type: "validation",
            status: 422,
            details: errorDetails,
          })
        );
      }

      throw new Error(`Failed to create bank: ${response.statusText}`);
    }

    const result = await response.json();
    console.log("Bank created successfully:", result);
    return result;
  } catch (error) {
    console.error("Create bank error:", error);
    throw error;
  }
};

// Update existing bank
export const updateBank = async (
  bankId: number,
  bankData: {
    bank_name: string;
    branch_name: string;
    account_name: string;
    status: string;
  }
) => {
  try {
    const response = await apiClient(`/banks/${bankId}`, {
      method: "PUT",
      body: JSON.stringify(bankData),
    });

    if (!response.ok) {
      const errorDetails = await response.json().catch(() => ({}));
      console.error("Update bank error:", response.status, errorDetails);

      if (response.status === 422) {
        throw new Error(
          JSON.stringify({
            type: "validation",
            status: 422,
            details: errorDetails,
          })
        );
      }

      throw new Error(`Failed to update bank: ${response.statusText}`);
    }

    const result = await response.json();
    console.log("Bank updated successfully:", result);
    return result;
  } catch (error) {
    console.error("Update bank error:", error);
    throw error;
  }
};

// Delete bank
export const deleteBank = async (bankId: number) => {
  try {
    const response = await apiClient(`/banks/${bankId}`, {
      method: "DELETE",
    });

    if (!response.ok) {
      const errorDetails = await response.json().catch(() => ({}));
      console.error("Delete bank error:", response.status, errorDetails);
      throw new Error(`Failed to delete bank: ${response.statusText}`);
    }

    // Some DELETE endpoints might return empty response
    const result = response.status === 204 ? {} : await response.json();
    console.log("Bank deleted successfully:", result);
    return result;
  } catch (error) {
    console.error("Delete bank error:", error);
    throw error;
  }
};

// Activate bank (toggle status)
export const activateBank = async (bankId: number) => {
  try {
    const response = await apiClient(`/banks/${bankId}/activate`, {
      method: "POST",
    });

    if (!response.ok) {
      const errorDetails = await response.json().catch(() => ({}));
      console.error("Activate bank error:", response.status, errorDetails);
      throw new Error(`Failed to activate bank: ${response.statusText}`);
    }

    const result = await response.json();
    console.log("Bank activation toggled successfully:", result);
    return result;
  } catch (error) {
    console.error("Activate bank error:", error);
    throw error;
  }
};

// ===== PLEDGE PAYMENT API FUNCTIONS =====

// Fetch all customers for dropdown selection
export const fetchCustomers = async () => {
  try {
    const response = await apiClient("/customers/", {
      method: "GET",
    });

    if (!response.ok) {
      const errorDetails = await response.json().catch(() => ({}));
      console.error("Fetch customers error:", response.status, errorDetails);
      throw new Error(`Failed to fetch customers: ${response.statusText}`);
    }

    const result = await response.json();
    console.log("Customers fetched successfully:", result);
    return result;
  } catch (error) {
    console.error("Fetch customers error:", error);
    throw error;
  }
};

// Fetch active pledges for a specific customer
// API Integration: GET /customers/{customer_id}/pledges/active?skip=0&limit=100
export const fetchCustomerPledges = async (
  customerId: number,
  skip = 0,
  limit = 100
) => {
  try {
    const response = await apiClient(
      `/customers/${customerId}/pledges/active?skip=${skip}&limit=${limit}`,
      {
        method: "GET",
      }
    );

    if (!response.ok) {
      const errorDetails = await response.json().catch(() => ({}));
      console.error(
        "Fetch customer pledges error:",
        response.status,
        errorDetails
      );
      throw new Error(
        `Failed to fetch customer pledges: ${response.statusText}`
      );
    }

    const result = await response.json();
    console.log("Customer pledges fetched successfully:", result);
    return result;
  } catch (error) {
    console.error("Fetch customer pledges error:", error);
    throw error;
  }
};

// Fetch detailed pledge information for payment
// API Integration: GET /pledges/{pledge_id}
export const fetchPledgeDetails = async (pledgeId: number) => {
  try {
    const response = await apiClient(`/pledges/${pledgeId}`, {
      method: "GET",
    });

    if (!response.ok) {
      const errorDetails = await response.json().catch(() => ({}));
      console.error(
        "Fetch pledge details error:",
        response.status,
        errorDetails
      );
      throw new Error(`Failed to fetch pledge details: ${response.statusText}`);
    }

    const result = await response.json();
    console.log("Pledge details fetched successfully:", result);
    return result;
  } catch (error) {
    console.error("Fetch pledge details error:", error);
    throw error;
  }
};

// Submit pledge payment
export const submitPledgePayment = async (paymentData: {
  pledge_id: number;
  payment_type: string;
  paid_amount: number;
  balance_amount: number;
  remarks?: string;
}) => {
  try {
    const response = await apiClient("/pledges/payment", {
      method: "POST",
      body: JSON.stringify(paymentData),
    });

    if (!response.ok) {
      const errorDetails = await response.json().catch(() => ({}));
      console.error("Submit payment error:", response.status, errorDetails);

      if (response.status === 422) {
        throw new Error(
          JSON.stringify({
            type: "validation",
            status: 422,
            details: errorDetails,
          })
        );
      }

      throw new Error(`Failed to submit payment: ${response.statusText}`);
    }

    const result = await response.json();
    console.log("Payment submitted successfully:", result);
    return result;
  } catch (error) {
    console.error("Submit payment error:", error);
    throw error;
  }
};

// Fetch payment history for a specific pledge
// API Integration: GET /pledges/{pledge_id}/payments
export const fetchPledgePayments = async (pledgeId: number) => {
  try {
    const response = await apiClient(`/pledges/${pledgeId}/payments`, {
      method: "GET",
    });

    if (!response.ok) {
      const errorDetails = await response.json().catch(() => ({}));
      console.error(
        "Fetch pledge payments error:",
        response.status,
        errorDetails
      );
      throw new Error(
        `Failed to fetch pledge payments: ${response.statusText}`
      );
    }

    const result = await response.json();
    console.log("Pledge payments fetched successfully:", result);
    return result;
  } catch (error) {
    console.error("Fetch pledge payments error:", error);
    throw error;
  }
};

export default apiClient;
