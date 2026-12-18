// A single reset edge, then arbitrary requests and data on every edge.
module fifo_formal(input wire clk, push, pop, input wire [7:0] wdata);
    reg rst_n = 0;
    always @(posedge clk) rst_n <= 1;

    wire [7:0] rdata;
    wire [2:0] count;
    wire full, empty;
    sync_fifo #(.DW(8), .AW(2)) dut (.*);

    // A shift queue models the interface without using DUT flags or pointers.
    reg [2:0] used = 0;
    reg [31:0] queue;
    reg seen_full = 0;
    wire take = pop && used != 0;
    wire put = push && used < 4;

    always @(posedge clk) if (rst_n) begin
        assert (used <= 4);
        assert (count == used);
        assert (empty == (used == 0));
        assert (full == (used == 4));
        if (used != 0) assert (rdata == queue[7:0]);

        if (take) queue <= queue >> 8;
        // On a simultaneous transfer the incoming byte goes after the shift.
        if (put) queue[8 * (used - take) +: 8] <= wdata;
        used <= used + put - take;

        if (full) seen_full <= 1;
        cover (full && push && pop);
        cover (seen_full && empty);

`ifdef CHALLENGE
        // Deliberately wrong for this FIFO. A full queue rejects the push.
        if ($past(rst_n && full && push && pop)) assert (count == 4);
`endif
    end
endmodule
