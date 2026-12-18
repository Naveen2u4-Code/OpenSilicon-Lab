// Byte stream from destination address through the fourth FCS octet.
// valid qualifies both data and last. No backpressure or length checking.
`timescale 1ns/1ps
module eth_fcs (
    input  logic       clk, rst_n, valid, last,
    input  logic [7:0] data,
    output logic       done, good
);
    localparam [31:0] INIT = 32'hffffffff, RESIDUE = 32'hdebb20e3;
    logic [31:0] crc;

    function automatic [31:0] update(input logic [31:0] state, input logic [7:0] octet);
        update = state ^ {24'b0, octet};
        for (int i = 0; i < 8; i++)
            update = (update >> 1) ^ (update[0] ? 32'hedb88320 : 0);
    endfunction
    wire [31:0] next_crc = update(crc, data);

    always_ff @(posedge clk) begin
        if (!rst_n) begin
            crc  <= INIT;
            done <= 0;
            good <= 0;
        end else begin
            done <= valid && last;
            good <= valid && last && next_crc == RESIDUE;
            if (valid) crc <= last ? INIT : next_crc;
        end
    end
endmodule
