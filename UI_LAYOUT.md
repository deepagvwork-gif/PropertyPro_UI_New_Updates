# UI Layout - Period Selector

## Header Layout (All Pages: Dashboard, Properties, Payments)

```
┌─────────────────────────────────────────────────────────────────────────────┐
│  Row 1: Logo & Navigation                                                    │
│  ┌──────┐                                                                     │
│  │ Logo │ PropertyPro  | Dashboard | Properties | Payments | ... | 🔔 User ↓ │
│  └──────┘                                                                     │
├─────────────────────────────────────────────────────────────────────────────┤
│  Row 2: Period Selector (Compact Inline)                                     │
│                                                                               │
│  Financial Year: [FY 2025-26 ▼]  Period: [◀] [Nov 2025 ▼] [▶] 🔄           │
│                                                                               │
└─────────────────────────────────────────────────────────────────────────────┘
```

## Compact Period Selector Breakdown

```
┌───────────────────────────────────────────────────────────────────────────┐
│  Financial Year    Period                                                  │
│  [FY 2025-26 ▼]   [◀] [Nov 2025 ▼] [▶] [🔄]                              │
│   Label + Select   Prev  Select    Next  Refresh                          │
└───────────────────────────────────────────────────────────────────────────┘
```

### Component Details:

1. **Financial Year Dropdown**
   - Label: "Financial Year" (small, gray)
   - Select: Shows current FY (e.g., "FY 2025-26")
   - Width: ~120px
   - Options: Last 7 years

2. **Period Dropdown**
   - Label: "Period" (small, gray)
   - Select: Shows current month (e.g., "Nov 2025")
   - Width: ~120px minimum
   - Options: 12 months of selected FY

3. **Navigation Arrows**
   - Previous (◀): Goes to previous month
   - Next (▶): Goes to next month (disabled if current month)
   - Small buttons with hover effect

4. **Refresh Button**
   - Icon: Circular arrow
   - Tooltip: "Refresh data"
   - Updates last updated timestamp

## Dashboard Cards Layout

```
┌─────────────────────┐  ┌─────────────────────┐
│ Pending Amount      │  │ Overdue Amount      │
│                     │  │                     │
│ ₹45,000            │  │ ₹30,000            │
│ Accumulated         │  │ Accumulated         │
│ ─────────────────── │  │ ─────────────────── │
│ ₹15,000            │  │ ₹10,000            │
│ Nov 2025           │  │ Nov 2025           │
└─────────────────────┘  └─────────────────────┘
```

## Properties List - Card View

```
┌────────────────────────────────────────┐
│  Property Image                         │
│                                         │
│  [occupied] [overdue]                   │
│  ┌──────────────────────────┐          │
│  │ ₹45,000  total          │          │
│  │ ₹15,000  Nov 2025       │          │
│  └──────────────────────────┘          │
└────────────────────────────────────────┘
```

## Property Details - Rent Status Card

```
┌────────────────────────────────────────────────────────────┐
│ 📈 Rent Status for Nov 2025                    [OVERDUE]   │
├────────────────────────────────────────────────────────────┤
│                                                             │
│  ₹45,000        ₹15,000        ₹20,000        ₹30,000     │
│  Total          Nov 2025       Pending        Overdue      │
│  Accumulated                                                │
│                                                             │
├────────────────────────────────────────────────────────────┤
│  Monthly Breakdown                                          │
│                                                             │
│  Month       Due        Paid       Unpaid      Status      │
│  ─────────────────────────────────────────────────────────│
│  Oct 2025   ₹15,000    ₹0         ₹15,000     [overdue]   │
│  Nov 2025   ₹15,000    ₹0         ₹15,000     [overdue]   │ ← Selected
│  ...                                                        │
└────────────────────────────────────────────────────────────┘
```

## Design Specifications

### Colors (Tailwind)
- **Pending:** orange-600 (accumulated), orange-500 (period)
- **Overdue:** red-600 (accumulated), red-500 (period)
- **Paid:** green-600
- **Labels:** gray-700 (text-xs)
- **Borders:** gray-200, gray-300

### Spacing
- Header Row 1: h-16 (64px)
- Header Row 2: py-3 (12px top/bottom)
- Period Selector gap: gap-3 (12px between sections)
- Card padding: p-4 to p-6
- Border: border-t with border-white/10

### Typography
- Labels: text-xs font-medium
- Dropdowns: text-sm
- Card amounts: text-2xl font-bold
- Card labels: text-xs or text-sm

### Responsive Behavior
- Desktop (md+): Full layout as shown
- Tablet: Period selector may wrap if needed
- Mobile: Optimized for tablet+ (phone needs testing)

---

**Key Design Principles:**
1. ✅ Compact - fits in single row
2. ✅ Consistent - same across all pages
3. ✅ Accessible - clear labels and tooltips
4. ✅ Intuitive - familiar dropdown + arrow navigation
5. ✅ Responsive - works on various screen sizes

