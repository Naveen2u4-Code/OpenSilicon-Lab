// mac: multiply and accumulate, with saturation.
// The old version was:  module mac (input clk, input [7:0] x, output [15:0] y);

module mac #(
    parameter W    = 8,            // width of each factor
    parameter ACCW = 20            // width of the sum
) (
    input  wire            clk,
    input  wire            rst_n,  // active low; input from the pad ring
    input  wire            en, clear,
    input  wire signed [W-1:0] a,
    input  wire signed [W-1:0] b,  /* input wire [3:0] shift, (removed
                                      in revision 2) */
    output reg  signed [ACCW-1:0] acc,
    output reg             valid,
    output wire            sat     // 1 when acc has reached its limit
);
    localparam signed [ACCW-1:0] MAX = {1'b0, {(ACCW-1){1'b1}}};

    reg  signed [W-1:0]    a_q, b_q;
    reg                    en_q;
    wire signed [2*W-1:0]  prod = a_q * b_q;
    wire signed [ACCW:0]   sum  = acc + prod;
    wire over = sum[ACCW] != sum[ACCW-1];

    assign sat = (acc == MAX) | (acc == ~MAX);

    always @(posedge clk) begin
        if (!rst_n) begin
            a_q <= 0;  b_q <= 0;  en_q <= 0;
            acc <= 0;  valid <= 0;
        end else begin
            a_q <= a;  b_q <= b;  en_q <= en;
            valid <= en_q;
            if (clear)     acc <= 0;
            else if (en_q) acc <= over ? (sum[ACCW] ? ~MAX : MAX) : sum[ACCW-1:0];
        end
    end
endmodule
