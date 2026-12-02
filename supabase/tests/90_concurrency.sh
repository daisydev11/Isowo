#!/usr/bin/env bash
# Two cashiers, one unit left. Real concurrency: separate psql sessions.
set -uo pipefail
q() { "$PG_BIN/psql" -X -q -At -h 127.0.0.1 -p "$PORT" -U postgres -d "$DB" "$@"; }
check() { if [ "$2" = "$3" ]; then echo "PASS: $1"; else echo "FAIL: $1 -- got '$2', wanted '$3'"; fi; }

A=$(q -c "select t.id('A')"); STORE=$(q -c "select t.id('A.store')")
LAMP=$(q -c "select t.id('A.lamp')"); RICE=$(q -c "select t.id('A.rice')")

sale_sql() {  # $1 user key, $2 product, $3 seconds to hold the transaction open after selling
  cat <<SQL
begin;
select t.login('$1');
select public.complete_sale('$A', '$STORE', jsonb_build_array(jsonb_build_object('product_id', '$2', 'quantity', 1)), 'cash', 999999) ->> 'receipt_no';
select pg_sleep($3);
commit;
SQL
}

# --- 1. The last unit: the first session sells and holds its transaction
#        open; the second starts while the first still holds the row lock.
BEFORE=$(q -c "select count(*) from public.sales where business_id = '$A'")
sale_sql uc "$LAMP" 2 | q >"$OUT/race_a.log" 2>&1 &
PID_A=$!
sleep 0.7
START=$(date +%s.%N)
sale_sql um "$LAMP" 0 | q >"$OUT/race_b.log" 2>&1
END=$(date +%s.%N)
wait $PID_A

OK_A=$(grep -c '^RCP-' "$OUT/race_a.log"); OK_B=$(grep -c '^RCP-' "$OUT/race_b.log")
check "last-unit race: exactly one of the two cashiers gets a receipt" "$((OK_A + OK_B))" "1"
check "last-unit race: the first cashier's sale went through" "$OK_A" "1"
check "last-unit race: the second cashier gets a clear error" "$(grep -c 'Only 0 left of Last Lamp' "$OUT/race_b.log")" "1"
check "last-unit race: the second cashier waited for the first to finish (row lock)" "$(echo "$END - $START > 0.8" | bc -l)" "1"
check "last-unit race: stock is 0, not negative" "$(q -c "select quantity from public.products where id = '$LAMP'")" "0"
check "last-unit race: one sale was recorded" "$(q -c "select count(*) - $BEFORE from public.sales where business_id = '$A'")" "1"
check "last-unit race: one stock movement for the lamp sale" "$(q -c "select count(*) from public.stock_movements where product_id = '$LAMP' and movement_type = 'sale'")" "1"

# --- 2. A crowd: 12 sessions at once for an item with 5 units. Exactly 5 win.
q -c "update public.products set quantity = 5 where id = '$RICE'" >/dev/null
BEFORE=$(q -c "select count(*) from public.sales where business_id = '$A'")
PIDS=()
for i in $(seq 1 12); do
  U=uc; [ $((i % 2)) = 0 ] && U=um
  sale_sql $U "$RICE" 0 | q >"$OUT/crowd_$i.log" 2>&1 &
  PIDS+=($!)
done
for p in "${PIDS[@]}"; do wait "$p"; done
WON=$(cat "$OUT"/crowd_*.log | grep -c '^RCP-')
LOST=$(cat "$OUT"/crowd_*.log | grep -c 'Only 0 left of Rice 5kg')
check "crowd of 12 for 5 units: exactly 5 sales succeed" "$WON" "5"
check "crowd of 12 for 5 units: the other 7 get the out-of-stock error" "$LOST" "7"
check "crowd of 12 for 5 units: no deadlocks or other errors" "$(cat "$OUT"/crowd_*.log | grep 'ERROR' | grep -v 'current transaction is aborted' | grep -vc 'Only 0 left')" "0"
check "crowd of 12 for 5 units: stock ends at exactly 0" "$(q -c "select quantity from public.products where id = '$RICE'")" "0"
check "crowd of 12 for 5 units: 5 sales recorded" "$(q -c "select count(*) - $BEFORE from public.sales where business_id = '$A'")" "5"
check "receipt numbers under concurrency: no duplicates and no gaps" \
  "$(q -c "select (count(*) = max(receipt_seq) and count(distinct receipt_seq) = count(*))::text from public.sales where business_id = '$A'")" "true"

# --- 3. Opposite cart order must not deadlock (rows are locked in a fixed order).
SOAP=$(q -c "select t.id('A.soap')"); DELIV=$(q -c "select t.id('A.delivery')")
q -c "update public.products set quantity = 200 where id in ('$RICE', '$SOAP')" >/dev/null
PIDS=()
for i in $(seq 1 10); do
  if [ $((i % 2)) = 0 ]; then X=$RICE; Y=$SOAP; else X=$SOAP; Y=$RICE; fi
  q >"$OUT/order_$i.log" 2>&1 <<SQL &
begin;
select t.login('uc');
select public.complete_sale('$A', '$STORE', jsonb_build_array(jsonb_build_object('product_id', '$X', 'quantity', 1), jsonb_build_object('product_id', '$Y', 'quantity', 1)), 'cash', 999999) ->> 'receipt_no';
select pg_sleep(0.2);
commit;
SQL
  PIDS+=($!)
done
for p in "${PIDS[@]}"; do wait "$p"; done
check "carts listing the same items in opposite order: all 10 complete, no deadlock" "$(cat "$OUT"/order_*.log | grep -c '^RCP-')" "10"
check "carts in opposite order: stock is right afterwards" "$(q -c "select string_agg(quantity::text, ',' order by name) from public.products where id in ('$RICE', '$SOAP')")" "190,190"
