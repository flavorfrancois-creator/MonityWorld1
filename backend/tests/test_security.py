from utils.security import check_rate
from database import gen_otp, gen_account


def test_rate_limit_blocks_after_limit():
    for _ in range(3):
        assert check_rate("t|1.1.1.1", 3, 60, now=100.0) == 0
    assert check_rate("t|1.1.1.1", 3, 60, now=101.0) > 0
    assert check_rate("t|1.1.1.1", 3, 60, now=170.0) == 0


def test_generators_format():
    assert len(gen_otp()) == 6 and gen_otp().isdigit()
    assert len(gen_account()) == 10
