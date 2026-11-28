// D08 lab: N-way round-robin arbiter.
//
// grant is one-hot (or zero when nobody requests). ptr holds the requester that has the
// highest priority next; after a grant is used it moves to the one just after the winner,
// so the winner drops to the lowest priority and every requester waits at most N-1 grants.
// 'accept' tells the arbiter that the current grant was used (the bus transfer finished);
// only then does the priority rotate.
module rr_arbiter #(
  parameter int N = 4,
  parameter int W = $clog2(N)
) (
  input  logic         clk,
  input  logic         rst_n,
  input  logic [N-1:0] req,
  input  logic         accept,
  output logic [N-1:0] grant
);
  logic [W-1:0] ptr;   // highest-priority requester this cycle
  logic [W-1:0] win;   // index of the winner

  always_comb begin
    grant = '0;
    win   = '0;
`ifdef BUG_FIXED_PRIO
    // BUG: fixed priority, the lowest index always wins
    for (int j = N - 1; j >= 0; j--)
      if (req[j]) begin grant = '0; grant[j] = 1'b1; win = W'(j); end
`else
    // scan from ptr + N-1 down to ptr, so the last hit is the first requester at or after ptr
    for (int j = N - 1; j >= 0; j--)
      if (req[(ptr + j) % N]) begin grant = '0; grant[(ptr + j) % N] = 1'b1; win = W'((ptr + j) % N); end
`endif
  end

  always_ff @(posedge clk or negedge rst_n) begin
    if (!rst_n)                 ptr <= '0;
    else if (accept && |grant)  ptr <= W'((win + 1) % N);
  end
endmodule
