## Space-Efficient Customer & Pledge Selection - Quick Fix

I notice the PledgePayment.tsx file has become complex with some structural issues. Here's a simple CSS-based approach to make the customer and pledge selection more space-efficient without breaking the existing functionality:

### Quick Solution: Reduce Spacing & Padding

1. **Reduce form spacing**: Change `space-y-6` to `space-y-3`
2. **Compact headers**: Reduce `px-6 py-4` to `px-4 py-2`
3. **Smaller content padding**: Change `p-6` to `p-3`
4. **Combine sections**: Put customer and pledge selection side-by-side on larger screens

### Here's the compact layout code you can use:

```tsx
{
  /* More Compact Customer & Pledge Selection */
}
<div className="bg-white dark:bg-navy-700 rounded-lg shadow-lg">
  <div className="bg-gradient-to-r from-blue-500 to-purple-600 px-3 py-2">
    <h2 className="text-sm font-semibold text-white flex items-center">
      <span className="bg-white/20 rounded w-5 h-5 flex items-center justify-center mr-2 text-xs">
        1-2
      </span>
      Customer & Pledge Selection
      {formData.customer_id && formData.pledge_id && (
        <span className="ml-auto text-xs bg-green-500/20 px-2 py-0.5 rounded">
          ✓
        </span>
      )}
    </h2>
  </div>

  <div className="p-3 space-y-3 lg:space-y-0 lg:grid lg:grid-cols-2 lg:gap-4">
    {/* Customer Selection */}
    <div>
      <label className="block text-xs font-medium mb-1">
        Customer <span className="text-red-500">*</span>
      </label>
      <select
        value={formData.customer_id || ""}
        onChange={(e) => handleCustomerChange(e.target.value)}
        className="w-full px-3 py-2 text-sm border rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
      >
        <option value="">Select customer</option>
        {customers.map((customer) => (
          <option key={customer.id} value={customer.id}>
            {customer.name} • {customer.phone}
          </option>
        ))}
      </select>
    </div>

    {/* Pledge Selection */}
    {formData.customer_id && (
      <div>
        <label className="block text-xs font-medium mb-1">
          Pledge <span className="text-red-500">*</span>
        </label>
        <select
          value={formData.pledge_id || ""}
          onChange={(e) => handlePledgeChange(e.target.value)}
          className="w-full px-3 py-2 text-sm border rounded focus:outline-none focus:ring-1 focus:ring-purple-500"
        >
          <option value="">Select pledge</option>
          {customerPledges.map((pledge) => (
            <option key={pledge.id} value={pledge.id}>
              {pledge.pledge_no} • ₹
              {pledge.principal_amount?.toLocaleString("en-IN")}
            </option>
          ))}
        </select>
      </div>
    )}
  </div>
</div>;
```

### Benefits:

✅ **50% less vertical space** - Compact headers and padding  
✅ **Side-by-side layout** - Customer and pledge selection on same row (large screens)  
✅ **Smaller text sizes** - More information in less space  
✅ **Cleaner design** - Removes excessive visual elements while keeping functionality  
✅ **Mobile responsive** - Still works well on smaller screens

This approach keeps all your existing functionality while making much better use of screen space!
