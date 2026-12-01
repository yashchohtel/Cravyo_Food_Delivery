import './NavbarBottom.css'
import { FiSearch } from "react-icons/fi";
import { useNavigate } from "react-router-dom";

const NavbarBottom = (props) => {

  const navigate = useNavigate();

  // destructure props
  const {
    userFoodPreference,  // user's current Food Preference
    setUserFoodPreference,   // update food preference
    setIsFoodDialogOpen, // to set food prefrence dialog open close state
  } = props;

  /* -------------------------------------- */

  // Handle veg mode button click
  const handleDialogClick = () => {

    // If already in veg mode, switch back to all directly
    if (userFoodPreference === "veg") {

      setUserFoodPreference("all");

      localStorage.setItem("userFoodPreference", JSON.stringify("all"));

      return;
    }

    // Otherwise open the food preference dialog
    setIsFoodDialogOpen(true);

  };

  return (

    <>

      {/* navbar bottom */}
      <section className="navbar-bottom container">

        {/* Search */}
        <button
          type="button"
          className="search-container"
          onClick={() => navigate("/search")}
          aria-label="Search food and restaurants"
        >

          {/* Search Icon */}
          <span className="searchIcon">
            <FiSearch />
          </span>

          {/* search input */}
          <span className="search-input">Search for food, restaurants...</span>

        </button>

        {/* veg mode button */}
        <div
          className="veg-mode"
          onClick={() => handleDialogClick()} // open food prefrence
        >

          <span className="veg-title"> VEG </span>

          <div className={`veg-switch ${userFoodPreference === "veg" ? "active" : ""}`}>
            <div className="veg-thumb"></div>
          </div>

        </div>

      </section>

    </>

  )

}

export default NavbarBottom;
