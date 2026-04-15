import streamlit as st
import pandas as pd
import plotly.express as px
from categoriser import categorise, CATEGORY_KEYWORDS
from mapper import map_csv
from corrections import load_corrections, save_correction, apply_corrections

st.set_page_config(page_title="Finance Tracker", page_icon="💰", layout="wide")

st.title("💰 Personal Finance Tracker")

# ── Sidebar ────────────────────────────────────────────────────────────────────
with st.sidebar:
    st.header("Upload Data")
    uploaded_file = st.file_uploader("Upload your bank CSV", type="csv")
    st.markdown("---")
    st.caption("Expected columns: Date, Description, Amount, Transaction Type, Category, Account Name")

# ── Load & process data ────────────────────────────────────────────────────────
@st.cache_data
def load_data(file):
    raw = pd.read_csv(file)
    raw.columns = raw.columns.str.strip()
    df, mapping, warnings = map_csv(raw)
    df["Month"] = df["Date"].dt.to_period("M").astype(str)
    df["Week"] = df["Date"].dt.to_period("W").astype(str)
    df["Year"] = df["Date"].dt.year.astype(str)
    return df, warnings

if uploaded_file is None:
    st.info("Upload a CSV file using the sidebar to get started.")
    st.stop()

df, warnings = load_data(uploaded_file)

# Apply auto-categorisation + user corrections
corrections = load_corrections()
df["Category"] = df["Description"].apply(
    lambda d: apply_corrections(d, categorise(d), corrections)
)

if warnings:
    for w in warnings:
        st.warning(w)

# ── Sidebar filters ────────────────────────────────────────────────────────────
with st.sidebar:
    st.header("Filters")

    time_period = st.selectbox("Group by", ["Month", "Week", "Year"])

    all_categories = sorted(df["Category"].unique())
    selected_categories = st.multiselect("Categories", all_categories, default=all_categories)

    all_accounts = sorted(df["Account Name"].unique())
    selected_accounts = st.multiselect("Accounts", all_accounts, default=all_accounts)

filtered = df[
    df["Category"].isin(selected_categories) &
    df["Account Name"].isin(selected_accounts)
]

debits = filtered[filtered["Transaction Type"] == "debit"]
credits = filtered[filtered["Transaction Type"] == "credit"]

# ── Tabs ───────────────────────────────────────────────────────────────────────
tab1, tab2, tab3, tab4 = st.tabs(["Overview", "Transactions", "Trends", "Budget"])

# ── Tab 1: Overview ────────────────────────────────────────────────────────────
with tab1:
    total_spent = debits["Amount"].sum()
    total_income = credits["Amount"].sum()
    net = total_income - total_spent
    top_category = debits.groupby("Category")["Amount"].sum().idxmax() if not debits.empty else "N/A"

    col1, col2, col3, col4 = st.columns(4)
    col1.metric("Total Spent", f"${total_spent:,.2f}")
    col2.metric("Total Income", f"${total_income:,.2f}")
    col3.metric("Net Balance", f"${net:,.2f}", delta=f"${net:,.2f}")
    col4.metric("Top Category", top_category)

    st.markdown("---")

    col_left, col_right = st.columns(2)

    with col_left:
        st.subheader("Spending by Category")
        cat_totals = debits.groupby("Category")["Amount"].sum().reset_index()
        fig = px.pie(cat_totals, names="Category", values="Amount", hole=0.4)
        fig.update_layout(margin=dict(t=0, b=0, l=0, r=0))
        st.plotly_chart(fig, use_container_width=True)

    with col_right:
        st.subheader(f"Spending Over Time ({time_period})")
        time_totals = debits.groupby(time_period)["Amount"].sum().reset_index()
        fig2 = px.line(time_totals, x=time_period, y="Amount", markers=True)
        fig2.update_layout(margin=dict(t=0, b=0, l=0, r=0))
        st.plotly_chart(fig2, use_container_width=True)

    # ── Month-over-month insights ──────────────────────────────────────────────
    st.markdown("---")
    st.subheader("Month-over-Month Insights")

    sorted_months = sorted(debits["Month"].unique())

    if len(sorted_months) >= 2:
        current_month = sorted_months[-1]
        previous_month = sorted_months[-2]

        current_spend = debits[debits["Month"] == current_month].groupby("Category")["Amount"].sum()
        previous_spend = debits[debits["Month"] == previous_month].groupby("Category")["Amount"].sum()

        all_cats = set(current_spend.index) | set(previous_spend.index)
        insights = []

        for cat in all_cats:
            curr = current_spend.get(cat, 0)
            prev = previous_spend.get(cat, 0)
            if prev > 0:
                pct_change = ((curr - prev) / prev) * 100
                if abs(pct_change) >= 10:
                    direction = "more" if pct_change > 0 else "less"
                    insights.append((abs(pct_change), cat, curr, prev, pct_change, direction))

        insights.sort(reverse=True)

        if insights:
            col_a, col_b = st.columns(2)
            increases = [(c, cat, curr, prev, pct, d) for c, cat, curr, prev, pct, d in insights if pct > 0]
            decreases = [(c, cat, curr, prev, pct, d) for c, cat, curr, prev, pct, d in insights if pct < 0]

            with col_a:
                st.markdown(f"**vs {previous_month}**")
                for _, cat, curr, prev, pct, _ in increases[:5]:
                    st.error(f"**{cat}** up {abs(pct):.0f}% — ${prev:,.0f} → ${curr:,.0f}")
            with col_b:
                st.markdown("&nbsp;")
                for _, cat, curr, prev, pct, _ in decreases[:5]:
                    st.success(f"**{cat}** down {abs(pct):.0f}% — ${prev:,.0f} → ${curr:,.0f}")

            total_curr = debits[debits["Month"] == current_month]["Amount"].sum()
            total_prev = debits[debits["Month"] == previous_month]["Amount"].sum()
            total_change = ((total_curr - total_prev) / total_prev) * 100 if total_prev > 0 else 0
            direction = "more" if total_change > 0 else "less"
            st.info(f"Overall you spent **{abs(total_change):.0f}% {direction}** in {current_month} compared to {previous_month} (${total_prev:,.0f} → ${total_curr:,.0f})")
        else:
            st.caption("No significant changes between the last two months.")
    else:
        st.caption("Need at least 2 months of data to show insights.")

# ── Tab 2: Transactions ────────────────────────────────────────────────────────
with tab2:
    st.subheader("All Transactions")
    st.caption("Change a category by editing the Category column directly. Corrections are remembered for future uploads.")

    search = st.text_input("Search by description")
    display = filtered.copy()
    if search:
        display = display[display["Description"].str.contains(search, case=False)]

    display = display.sort_values("Date", ascending=False).reset_index(drop=True)

    all_categories = sorted(CATEGORY_KEYWORDS.keys()) + ["Other"]

    edited = st.data_editor(
        display[["Date", "Description", "Amount", "Transaction Type", "Category", "Account Name"]],
        column_config={
            "Category": st.column_config.SelectboxColumn(
                "Category",
                options=all_categories,
                required=True,
            )
        },
        use_container_width=True,
        hide_index=True,
    )

    # Save any category changes the user made
    changed = edited[edited["Category"] != display["Category"]]
    if not changed.empty:
        for _, row in changed.iterrows():
            save_correction(row["Description"], row["Category"])
        st.success(f"Saved {len(changed)} correction(s). They'll apply automatically next time.")

# ── Tab 3: Trends ──────────────────────────────────────────────────────────────
with tab3:
    st.subheader(f"Monthly Spend by Category")
    monthly_cat = debits.groupby(["Month", "Category"])["Amount"].sum().reset_index()
    fig3 = px.bar(monthly_cat, x="Month", y="Amount", color="Category", barmode="stack")
    st.plotly_chart(fig3, use_container_width=True)

    st.subheader("Top 10 Merchants")
    top_merchants = debits.groupby("Description")["Amount"].sum().nlargest(10).reset_index()
    fig4 = px.bar(top_merchants, x="Amount", y="Description", orientation="h")
    fig4.update_layout(yaxis=dict(autorange="reversed"))
    st.plotly_chart(fig4, use_container_width=True)

# ── Tab 4: Budget ──────────────────────────────────────────────────────────────
with tab4:
    st.subheader("Monthly Budget")
    st.caption("Set a monthly budget for each category and see how you're tracking.")

    categories = sorted(debits["Category"].unique())
    latest_month = debits["Month"].max()
    monthly_spend = debits[debits["Month"] == latest_month].groupby("Category")["Amount"].sum()

    for cat in categories:
        spent = monthly_spend.get(cat, 0)
        budget = st.number_input(f"{cat} budget ($)", min_value=0, value=500, step=50, key=cat)

        if budget > 0:
            pct = min(spent / budget, 1.0)
            over = spent > budget
            color = "🔴" if over else "🟢"
            label = f"{color} {cat}: ${spent:,.2f} / ${budget:,.2f}"
            st.write(label)
            st.progress(pct)

            if over:
                excess = spent - budget
                st.caption(f"⚠️ You're ${excess:,.2f} over budget this month.")
        st.markdown("---")
