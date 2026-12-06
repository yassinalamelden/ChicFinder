from chic_finder.catalog import Product, _describe_store, _image_index, clean_title, group_for


def _p(source="x", gender="Women", group="Tops"):
    return Product(
        key=f"{source}_1", product_id="1", source=source, title="t", brand="b", store_name="S",
        category="", subcategory="", group=group, gender=gender, price=100.0, product_url=None,
    )


class TestGroupFor:
    def test_subcategory_wins_over_category(self):
        assert group_for("Tops", "Jeans", "") == "Bottoms"

    def test_falls_back_to_title_when_category_is_generic(self):
        assert group_for("All", "All", "Brown Ruffles V Neck Blouse") == "Tops"

    def test_shoes_and_accessories(self):
        assert group_for("Footwear", "", "") == "Shoes"
        assert group_for("", "", "Canvas tote bag") == "Accessories"

    def test_dress_and_outerwear(self):
        assert group_for("Dresses", "", "") == "Dresses"
        assert group_for("", "Blazers", "") == "Outerwear"

    def test_unknown_is_other(self):
        assert group_for("Underwear", "Underwear", "Boxer") == "Other"


class TestCleanTitle:
    def test_strips_sku_prefix(self):
        assert clean_title("R208722 - Sleeveless Dress", "", "", "Ravin") == "Sleeveless Dress"

    def test_sku_only_falls_back_to_type(self):
        assert clean_title("TSH26SPR20325TM1", "T-Shirt", "Tops", "Town Team") == "Town Team T-Shirt"

    def test_normal_title_untouched(self):
        assert clean_title("Printed Viscose Blouse", "", "", "Mobaco") == "Printed Viscose Blouse"


class TestImageIndex:
    def test_plain(self):
        assert _image_index("tomato_9215097798909_2.png", "9215097798909") == (2, False)

    def test_augmented(self):
        assert _image_index("asili_asili_7560864071929_0_aug1.jpg", "7560864071929") == (0, True)


class TestDescribeStore:
    def test_kids_only(self):
        prods = [_p(gender="Kids") for _ in range(10)]
        assert _describe_store(prods, {"Sets": 6, "Tops": 4}) == "Kidswear: sets and tops."

    def test_mixed_audience_ignores_small_share(self):
        prods = [_p(gender="Women")] * 6 + [_p(gender="Men")] * 3 + [_p(gender="Kids")]
        desc = _describe_store(prods, {"Tops": 5, "Bottoms": 3, "Dresses": 2, "Other": 9})
        assert desc == "Women's & men's fashion: tops, bottoms and dresses."
